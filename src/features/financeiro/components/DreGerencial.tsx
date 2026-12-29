import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import SensitiveValue from '@/components/dashboard/SensitiveValue';
import { useDre } from '../hooks/useRelatoriosGerenciais';
import { construirDre, MESES_DRE } from '../relatoriosGerenciais';
import { fmt } from '../utils';
import TabelaSkeleton from './TabelaSkeleton';
import ErroCarregamento from './ErroCarregamento';
import { toast } from 'sonner';
export default function DreGerencial({fim,centro,centroNome}:{fim:string;centro:string;centroNome:string}) {
  const {role}=useAuth();const [params,setParams]=useSearchParams();const ano=Number(params.get('dreAno')??fim.slice(0,4));const regime=params.get('regime')==='caixa'?'caixa':'competencia';
  const [abertos,setAbertos]=useState(['custo_direto']);const [exportando,setExportando]=useState(false);const q=useDre(ano,centro,regime);
  if(role!=='admin'&&role!=='super_admin')return null;
  const valido=Number.isInteger(ano)&&ano>=1&&ano<=9999;
  const rows=construirDre(q.data?.linhas??[]);const visiveis=rows.filter(r=>!r.categoria||abertos.includes(r.grupo));
  const mudar=(key:string,v:string)=>setParams(p=>{const n=new URLSearchParams(p);n.set(key,v);return n;},{replace:true});
  async function exportar(excel:boolean) {setExportando(true);try{const e=await import('../exportarGerenciais');if(excel)await e.exportarDreExcel(rows,ano,regime,centroNome);else {const {head}=e.estruturaDre(rows);await e.exportarPdfGerencial('DRE Gerencial',`Ano: ${ano} · Regime: ${regime==='caixa'?'Caixa':'Competência'} · ${centroNome}`,head,rows.map(r=>[r.nome,...r.meses.map(e.valorDrePdf),e.valorDrePdf(r.total),r.pct===null?'—':`${r.pct.toFixed(2)}%`]),`dre_${ano}_${regime}.pdf`,true);}}catch{toast.error('Não foi possível exportar a DRE. Tente novamente.');}finally{setExportando(false);}}
  return <div className="space-y-4"><div className="flex flex-wrap items-end gap-3"><div><Label htmlFor="dre-ano">Ano</Label><Input id="dre-ano" type="number" min={1} max={9999} className="w-28" value={params.get('dreAno')??ano} onChange={e=>mudar('dreAno',e.target.value)}/></div><div className="flex gap-1" role="group" aria-label="Regime da DRE">{[['competencia','Competência'],['caixa','Caixa']].map(([id,nome])=><Button key={id} variant={regime===id?'default':'outline'} aria-pressed={regime===id} onClick={()=>mudar('regime',id)}>{nome}</Button>)}</div><div className="flex gap-2 sm:ml-auto"><Button variant="outline" disabled={!q.data||q.isFetching||exportando||!valido} onClick={()=>exportar(false)}>PDF</Button><Button variant="outline" disabled={!q.data||q.isFetching||exportando||!valido} onClick={()=>exportar(true)}>Excel para o contador</Button></div></div>
    <p className="text-sm text-muted-foreground">{regime==='competencia'?'Competência: pela data do serviço ou da compra — mostra se a empresa está lucrando.':'Caixa: pela data do recebimento ou do pagamento — mostra o que passou pelo caixa.'}</p>
    {!valido?<p role="alert" className="text-destructive">Informe um ano entre 1 e 9999.</p>:q.isLoading?<TabelaSkeleton/>:q.isError?<ErroCarregamento onRetry={()=>q.refetch()}/>:<Card><CardContent className="p-0"><Table className="min-w-[1500px]"><TableHeader><TableRow><TableHead className="sticky left-0 z-20 bg-card min-w-[240px]">DRE Gerencial</TableHead>{[...MESES_DRE,'Total','% da receita'].map(m=><TableHead key={m} className="text-right">{m}</TableHead>)}</TableRow></TableHeader><TableBody>{visiveis.map(r=><TableRow key={r.id} className={r.resultado?'bg-muted/40 font-semibold':''}><TableCell className={`sticky left-0 z-10 ${r.resultado?'bg-muted':'bg-card'} ${r.destaque?'text-primary font-bold':''}`}>{r.grupo&&!r.categoria?<Button variant="ghost" className="h-auto p-0 text-left whitespace-normal justify-start" aria-expanded={abertos.includes(r.grupo)} onClick={()=>setAbertos(a=>a.includes(r.grupo)?a.filter(g=>g!==r.grupo):[...a,r.grupo])}>{abertos.includes(r.grupo)?'−':'+'} {r.nome}</Button>:<span className={r.categoria?'pl-5 text-muted-foreground':''}>{r.nome}</span>}</TableCell>{[...r.meses,r.total].map((v,i)=><TableCell key={i} className={`text-right whitespace-nowrap ${v<0?'text-destructive':''} ${r.destaque?'font-bold':''}`}><SensitiveValue>{v===0?'—':fmt(v)}</SensitiveValue></TableCell>)}<TableCell className={`text-right ${r.pct!==null&&r.pct<0?'text-destructive':''}`}><SensitiveValue>{r.pct===null?'—':`${r.pct.toFixed(2)}%`}</SensitiveValue></TableCell></TableRow>)}</TableBody></Table></CardContent></Card>}
  </div>;
}
