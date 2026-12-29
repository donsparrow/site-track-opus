import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import SensitiveValue from '@/components/dashboard/SensitiveValue';
import { useFluxoCaixa } from '../hooks/useRelatoriosGerenciais';
import { calcularFluxo } from '../relatoriosGerenciais';
import { fmt, fmtData } from '../utils';
import TabelaSkeleton from './TabelaSkeleton';
import ErroCarregamento from './ErroCarregamento';
import { toast } from 'sonner';
export default function FluxoCaixaFinanceiro({inicio,fim,centro,centroNome}:{inicio:string;fim:string;centro:string;centroNome:string}) {
  const [params,setParams]=useSearchParams();const previstos=params.get('previstos')!=='nao';const [exportando,setExportando]=useState(false);
  const q=useFluxoCaixa(inicio,fim,centro,previstos);
  if(q.isLoading) return <TabelaSkeleton/>;if(q.isError) return <ErroCarregamento onRetry={()=>q.refetch()}/>;if(!q.data) return null;
  const f=calcularFluxo(q.data);
  const money=(v:number)=><SensitiveValue>{fmt(v)}</SensitiveValue>;
  async function pdf() {setExportando(true);try {const {exportarPdfGerencial}=await import('../exportarGerenciais');await exportarPdfGerencial('Fluxo de Caixa',`${fmtData(inicio)} a ${fmtData(fim)} · ${centroNome} · ${previstos?'Inclui previstos':'Somente realizados'}`,['Data','Descrição','Centro · categoria','Entrada','Saída','Saldo'],[['—','Saldo anterior ao período','—','—','—',fmt(q.data.saldo_inicial)],...f.linhas.map(m=>[fmtData(m.data),`${m.descricao}${m.previsto?' [Previsto]':''}`,`${m.centro}${m.cliente?' · '+m.cliente:''} · ${m.categoria}`,m.tipo==='entrada'?fmt(m.valor):'—',m.tipo==='saida'?fmt(m.valor):'—',fmt(m.saldo)])],'fluxo_caixa.pdf',true);}catch {toast.error('Não foi possível exportar o Fluxo de Caixa. Tente novamente.');}finally{setExportando(false);}}
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Switch id="previstos" checked={previstos} onCheckedChange={v=>setParams(p=>{const n=new URLSearchParams(p);n.set('previstos',v?'sim':'nao');return n;},{replace:true})}/><Label htmlFor="previstos">Mostrar lançamentos previstos</Label></div><Button variant="outline" disabled={exportando||q.isFetching} onClick={pdf}>{exportando?'Exportando…':'Exportar Fluxo PDF'}</Button></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{[['Saldo inicial',q.data.saldo_inicial,null],['Entradas realizadas',f.entradas,f.entradasPrevistas],['Saídas realizadas',f.saidas,f.saidasPrevistas],['Saldo realizado',f.realizado,null],['Saldo previsto no fim do período',f.previsto,null]].map(([nome,valor,prev],i)=><Card key={String(nome)} className={i===4?'border-warning/40 bg-warning/10':''}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{nome}</p><p className={`mt-2 text-xl font-bold ${Number(valor)<0?'text-destructive':i===4?'text-warning':''}`}>{money(Number(valor))}</p>{prev!==null&&<p className="mt-1 text-xs text-muted-foreground">+ {money(Number(prev))} previstas</p>}</CardContent></Card>)}</div>
    <Card><CardContent className="p-0"><div className="hidden md:block"><Table><TableHeader><TableRow>{['Data','Descrição','Centro de custo · categoria','Entrada','Saída','Saldo'].map(h=><TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody><TableRow className="bg-muted/40"><TableCell colSpan={5}>Saldo anterior ao período</TableCell><TableCell className={q.data.saldo_inicial<0?'text-destructive':''}>{money(q.data.saldo_inicial)}</TableCell></TableRow>{f.linhas.map(m=><TableRow key={`${m.origem}-${m.origem_id}-${m.previsto}`} className={m.previsto?'italic text-muted-foreground bg-muted/20':''}><TableCell className="whitespace-nowrap">{fmtData(m.data)}</TableCell><TableCell>{m.descricao} {m.previsto&&<Badge variant="outline">Previsto</Badge>}</TableCell><TableCell><p>{m.centro}{m.cliente&&` · ${m.cliente}`}</p><p className="text-xs text-muted-foreground">{m.categoria}</p></TableCell><TableCell className="text-success whitespace-nowrap">{m.tipo==='entrada'?money(m.valor):'—'}</TableCell><TableCell className="text-destructive whitespace-nowrap">{m.tipo==='saida'?money(m.valor):'—'}</TableCell><TableCell className={`font-semibold whitespace-nowrap ${m.saldo<0?'text-destructive':''}`}>{money(m.saldo)}</TableCell></TableRow>)}</TableBody></Table></div>
    <div className="md:hidden space-y-3 p-3"><p className="text-sm">Saldo anterior ao período: {money(q.data.saldo_inicial)}</p>{f.linhas.map(m=><Card key={`${m.origem}-${m.origem_id}-${m.previsto}`} className={m.previsto?'italic text-muted-foreground bg-muted/20':''}><CardContent className="p-4 space-y-2"><div className="font-medium break-words">{m.descricao} {m.previsto&&<Badge variant="outline">Previsto</Badge>}</div><p className="text-xs break-words">{fmtData(m.data)} · {m.centro}{m.cliente&&` · ${m.cliente}`} · {m.categoria}</p><p className={m.tipo==='entrada'?'text-success':'text-destructive'}>{m.tipo==='entrada'?'Entrada':'Saída'}: {money(m.valor)}</p><p className={m.saldo<0?'text-destructive':''}>Saldo: {money(m.saldo)}</p></CardContent></Card>)}</div>{!f.linhas.length&&<p className="p-8 text-center text-muted-foreground">Nenhuma movimentação encontrada.</p>}</CardContent></Card>
    <p className="text-xs text-muted-foreground">Saldo do sistema: soma do que foi recebido e pago no GestãoPro. Não precisa bater com o extrato do banco.</p>
  </div>;
}
