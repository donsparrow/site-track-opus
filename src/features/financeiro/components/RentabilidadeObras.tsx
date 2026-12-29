import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import SensitiveValue from '@/components/dashboard/SensitiveValue';
import { useValueVisibility } from '@/hooks/useValueVisibility';
import { useRentabilidade } from '../hooks/useRelatoriosGerenciais';
import { ordenarRentabilidade, corMargem, type RentabilidadeObra } from '../relatoriosGerenciais';
import { fmt } from '../utils';
import TabelaSkeleton from './TabelaSkeleton';
import ErroCarregamento from './ErroCarregamento';
const cores = {success: {text:'text-success',bg:'bg-success'},warning:{text:'text-warning',bg:'bg-warning'},destructive:{text:'text-destructive',bg:'bg-destructive'},muted:{text:'text-muted-foreground',bg:'bg-muted'}};
const dica='Somado das receitas — informe o valor do contrato no card Executado × Pago da obra';
const status:Record<string,string>={andamento:'Em andamento',concluida:'Concluída',concluido:'Concluída',planejamento:'Planejamento',paralisada:'Paralisada'};
export default function RentabilidadeObras({centro,onVerLancamentos}:{centro:string;onVerLancamentos:(id:string)=>void}) {
  const {role}=useAuth();const {hidden}=useValueVisibility();const [params,setParams]=useSearchParams();const q=useRentabilidade(centro);
  if(role!=='admin'&&role!=='super_admin')return null;
  const coluna=params.get('rentSort')==='resultado'?'resultado':'margem_pct';const asc=params.get('rentDir')!=='desc';
  const rows=ordenarRentabilidade(q.data??[],coluna,asc);
  const sort=(c:string)=>setParams(p=>{const n=new URLSearchParams(p);n.set('rentSort',c);n.set('rentDir',c===coluna&&asc?'desc':'asc');return n;},{replace:true});
  const money=(v:number)=><SensitiveValue>{fmt(v)}</SensitiveValue>;
  const contrato=(r:RentabilidadeObra)=>r.contrato_informado?money(r.contrato):<Tooltip><TooltipTrigger asChild><button type="button" className="underline decoration-dotted underline-offset-4" aria-label={`Contrato estimado: ${r.nome}`}>{money(r.contrato)} *</button></TooltipTrigger><TooltipContent className="max-w-xs">{dica}</TooltipContent></Tooltip>;
  const margem=(r:RentabilidadeObra)=><div className={`min-w-20 ${cores[corMargem(r.margem_pct)].text}`}><SensitiveValue>{r.margem_pct===null?'—':`${r.margem_pct.toFixed(2)}%`}</SensitiveValue>{!hidden&&r.margem_pct!==null&&<div className="mt-1 h-1.5 w-full rounded bg-muted" aria-hidden="true"><div className={`h-full rounded ${cores[corMargem(r.margem_pct)].bg}`} style={{width:`${Math.max(0,Math.min(100,r.margem_pct))}%`}}/></div>}</div>;
  const custo=(r:RentabilidadeObra)=><SensitiveValue>{r.custo_sobre_contrato_pct===null?'—':`${r.custo_sobre_contrato_pct.toFixed(2)}%`}</SensitiveValue>;
  return <div className="space-y-4"><Badge variant="outline" className="whitespace-normal">Somente diretor · nunca aparece para síndico, cliente ou funcionário</Badge><div className="flex gap-2 md:hidden"><Button variant="outline" onClick={()=>sort('margem_pct')}>Margem {coluna==='margem_pct'?(asc?'↑':'↓'):''}</Button><Button variant="outline" onClick={()=>sort('resultado')}>Resultado {coluna==='resultado'?(asc?'↑':'↓'):''}</Button></div>
    {q.isLoading?<TabelaSkeleton/>:q.isError?<ErroCarregamento onRetry={()=>q.refetch()}/>:<><Card className="hidden md:block"><CardContent className="p-0"><Table><TableHeader><TableRow>{['Obra','Contrato','Recebido','A receber','Diárias','Materiais','Outros custos'].map(h=><TableHead key={h}>{h}</TableHead>)}{[['resultado','Resultado'],['margem_pct','Margem']].map(([c,n])=><TableHead key={c} aria-sort={coluna===c?(asc?'ascending':'descending'):'none'}><Button variant="ghost" className="p-0 h-auto" onClick={()=>sort(c)}>{n} {coluna===c?(asc?'↑':'↓'):''}</Button></TableHead>)}<TableHead>Custo/contrato</TableHead><TableHead>Ações</TableHead></TableRow></TableHeader><TableBody>{rows.map(r=><TableRow key={r.obra_id}><TableCell><p className="font-medium">{r.nome}</p><Badge variant="outline">{status[r.status]??r.status}</Badge></TableCell><TableCell>{contrato(r)}</TableCell>{[r.recebido,r.a_receber,r.diarias,r.materiais,r.outros_custos].map((v,i)=><TableCell key={i} className="whitespace-nowrap">{money(v)}</TableCell>)}<TableCell className={r.resultado<0?'text-destructive':'text-success'}>{money(r.resultado)}</TableCell><TableCell>{margem(r)}</TableCell><TableCell>{custo(r)}</TableCell><TableCell><Button variant="outline" size="sm" onClick={()=>onVerLancamentos(r.obra_id)}>Ver lançamentos</Button></TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
    <div className="grid gap-3 md:hidden">{rows.map(r=><Card key={r.obra_id}><CardContent className="p-4 space-y-3"><div><h3 className="font-semibold break-words">{r.nome}</h3><Badge variant="outline">{status[r.status]??r.status}</Badge></div><dl className="grid grid-cols-2 gap-3 text-sm">{[['Contrato',contrato(r)],['Recebido',money(r.recebido)],['A receber',money(r.a_receber)],['Diárias',money(r.diarias)],['Materiais',money(r.materiais)],['Outros custos',money(r.outros_custos)],['Resultado',<span className={r.resultado<0?'text-destructive':'text-success'}>{money(r.resultado)}</span>],['Margem',margem(r)],['Custo/contrato',custo(r)]].map(([n,v])=><div key={String(n)}><dt className="text-xs text-muted-foreground">{n}</dt><dd className="font-medium">{v}</dd></div>)}</dl><Button variant="outline" className="w-full" onClick={()=>onVerLancamentos(r.obra_id)}>Ver lançamentos</Button></CardContent></Card>)}</div>{!rows.length&&<p className="py-8 text-center text-muted-foreground">Nenhuma obra com lançamentos neste centro.</p>}</>}
    <p className="text-xs text-muted-foreground">Resultado = parcelas já faturadas até hoje − custos diretos lançados na obra. Margem = resultado ÷ faturado. Despesas fixas da empresa não entram aqui; elas aparecem na DRE.</p><p className="text-xs text-muted-foreground">Diferente do card Executado × Pago (que o cliente pode ver), esta tela mostra o lucro da J&A em cada obra.</p>
  </div>;
}
