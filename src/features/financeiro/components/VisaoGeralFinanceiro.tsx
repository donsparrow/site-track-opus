import { ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { ArrowDownLeft, ArrowUpRight, CircleDollarSign, Percent, Wallet, Clock } from 'lucide-react';
import SensitiveValue from '@/components/dashboard/SensitiveValue';
import { useValueVisibility } from '@/hooks/useValueVisibility';
import { useVisaoGeral } from '../hooks/useVisaoGeral';
import type { ChipConta } from '../contas';
import { fmt } from '../utils';
import { formatarDataBR } from '@/lib/dataLocal';

const colors = { green: 'hsl(var(--success))', red: 'hsl(var(--destructive))', amber: 'hsl(var(--warning))', primary: 'hsl(var(--primary))', gray: 'hsl(var(--muted-foreground))' };
export const corMargem = (valor: number) => valor >= 35 ? colors.green : valor >= 20 ? colors.amber : colors.red;
const tooltipStyle = { background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--foreground))' };
const moneyTooltip = (valor: number) => fmt(Number(valor));
const compactMoney = (valor: number) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(valor);
const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function Grafico({ titulo, vazio, children, rodape, hidden }: { titulo: string; vazio: boolean; children: ReactNode; rodape?: string; hidden: boolean }) {
  return <Card className="min-w-0"><CardHeader className="pb-2"><CardTitle className="text-base">{titulo}</CardTitle></CardHeader>
    <CardContent><div className="h-[260px] min-w-0" role="img" aria-label={titulo}>
      {hidden || vazio ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{hidden ? 'Valores ocultos' : 'Sem lançamentos no período'}</div> : children}
    </div>{rodape && <p className="mt-3 text-xs text-muted-foreground">{rodape}</p>}</CardContent>
  </Card>;
}

export default function VisaoGeralFinanceiro({ inicio, fim, centro, onAbrir }: { inicio: string; fim: string; centro: string; onAbrir: (aba: 'receber' | 'pagar', chip: ChipConta) => void }) {
  const { data, isLoading, isError, refetch } = useVisaoGeral(inicio, fim, centro);
  const { hidden } = useValueVisibility();
  if (isLoading) return <div className="space-y-6" aria-label="Carregando visão geral"><div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36" />)}</div><Skeleton className="h-80" /></div>;
  if (isError) return <Card><CardContent className="p-6 text-center space-y-3"><p>Não foi possível carregar a Visão Geral.</p><Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button></CardContent></Card>;
  if (!data) return null;
  const { kpis: k, mensal, projecao, despesas_categoria, receitas_categoria, margem_obras } = data;
  const cards = [
    { label: 'Recebido', valor: fmt(k.recebido), sub: 'no período · caixa', Icon: ArrowDownLeft, color: 'text-success' },
    { label: 'Pago', valor: fmt(k.pago), sub: 'no período · caixa', Icon: ArrowUpRight, color: 'text-destructive' },
    { label: 'Resultado de caixa', valor: fmt(k.saldo_periodo), sub: 'no período · caixa', Icon: Wallet, color: k.saldo_periodo < 0 ? 'text-destructive' : 'text-success' },
    { label: 'A receber 30 dias', valor: fmt(k.a_receber_30), sub: 'a partir de hoje', Icon: CircleDollarSign, color: 'text-success', extras: <>{k.a_receber_vencido_qtd > 0 && <button type="button" aria-label="Ver parcelas vencidas" onClick={() => onAbrir('receber', 'vencidas')} className="block text-left text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"><SensitiveValue>{fmt(k.a_receber_vencido)}</SensitiveValue> vencidos ({k.a_receber_vencido_qtd})</button>}</> },
    { label: 'A pagar 30 dias', valor: fmt(k.a_pagar_30), sub: 'a partir de hoje', Icon: Clock, color: 'text-destructive', extras: <>{k.a_pagar_vencido_qtd > 0 && <button type="button" aria-label="Ver despesas vencidas" onClick={() => onAbrir('pagar', 'vencidas')} className="block text-left text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"><SensitiveValue>{fmt(k.a_pagar_vencido)}</SensitiveValue> vencidos ({k.a_pagar_vencido_qtd})</button>}{k.a_pagar_sem_vencimento_qtd > 0 && <button type="button" aria-label="Ver despesas sem vencimento" onClick={() => onAbrir('pagar', 'aberto')} className="block text-left text-muted-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"><SensitiveValue>{fmt(k.a_pagar_sem_vencimento)}</SensitiveValue> sem vencimento ({k.a_pagar_sem_vencimento_qtd})</button>}</> },
    { label: 'Margem de contribuição', valor: k.margem_contribuicao_pct === null ? '—' : `${Number(k.margem_contribuicao_pct).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`, sub: 'competência', Icon: Percent, color: 'text-primary' },
  ];
  return <div className="space-y-6">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">{cards.map(({ label, valor, sub, Icon, color, extras }) => <Card key={label} className="min-w-0">
      <CardContent className="p-4"><div className="mb-3 flex items-start justify-between gap-2"><h2 className="text-sm font-medium">{label}</h2><Icon className={`h-4 w-4 shrink-0 ${color}`} /></div>
        <p className={`break-words text-xl font-bold tracking-tight ${color}`}><SensitiveValue>{valor}</SensitiveValue></p><p className="mt-1 text-xs text-muted-foreground">{sub}</p><div className="mt-2 space-y-1 text-xs">{extras}</div>
      </CardContent></Card>)}</div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3"><div className="min-w-0 lg:col-span-2">
      <Grafico titulo="Entradas × saídas por mês" hidden={hidden} vazio={!mensal.some(m => m.entradas || m.saidas || m.saldo_acumulado)}>
        <ResponsiveContainer width="100%" height="100%"><ComposedChart data={mensal} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" vertical={false} /><XAxis dataKey="mes" tickFormatter={mes => meses[Number(mes.slice(5)) - 1]} tick={{ fill: colors.gray, fontSize: 11 }} /><YAxis tickFormatter={compactMoney} tick={{ fill: colors.gray, fontSize: 11 }} width={50} />
          <Tooltip contentStyle={tooltipStyle} formatter={moneyTooltip} labelFormatter={mes => String(mes)} /><Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar maxBarSize={18} dataKey="entradas" name="Entradas" fill={colors.green} radius={[3, 3, 0, 0]} /><Bar maxBarSize={18} dataKey="saidas" name="Saídas" fill={colors.red} radius={[3, 3, 0, 0]} /><Line dataKey="saldo_acumulado" name="Saldo acumulado" stroke={colors.amber} strokeWidth={2} dot={false} />
        </ComposedChart></ResponsiveContainer>
      </Grafico></div>
      <Grafico titulo="Fluxo projetado · 90 dias" hidden={hidden} vazio={!projecao.pontos.some(p => p.saldo)} rodape="Vencidos não entram na projeção">
        <ResponsiveContainer width="100%" height="100%"><AreaChart data={projecao.pontos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" vertical={false} /><XAxis dataKey="data" tickFormatter={d => formatarDataBR(d).slice(0, 5)} tick={{ fill: colors.gray, fontSize: 11 }} minTickGap={24} /><YAxis tickFormatter={compactMoney} tick={{ fill: colors.gray, fontSize: 11 }} width={50} />
          <Tooltip contentStyle={tooltipStyle} formatter={moneyTooltip} labelFormatter={d => formatarDataBR(String(d))} /><Area dataKey="saldo" name="Saldo projetado" stroke={colors.primary} fill={colors.primary} fillOpacity={0.12} strokeDasharray="5 4" strokeWidth={2} />
        </AreaChart></ResponsiveContainer>
      </Grafico>
    </div>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <Grafico titulo="Despesas por categoria" hidden={hidden} vazio={!despesas_categoria.length}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={despesas_categoria} layout="vertical" margin={{ right: 12, left: 0 }}>
          <XAxis type="number" tickFormatter={compactMoney} tick={{ fill: colors.gray, fontSize: 10 }} /><YAxis type="category" dataKey="nome" width={115} tick={{ fill: colors.gray, fontSize: 10 }} tickFormatter={v => v.length > 19 ? `${v.slice(0, 18)}…` : v} />
          <Tooltip contentStyle={tooltipStyle} formatter={moneyTooltip} /><Bar maxBarSize={18} dataKey="total" name="Total" radius={[0, 3, 3, 0]}>{despesas_categoria.map(c => <Cell key={c.categoria_id} fill={c.grupo === 'custo_direto' ? colors.red : c.grupo === 'despesa_fixa' ? colors.primary : c.grupo === 'imposto' ? colors.amber : colors.gray} />)}</Bar>
        </BarChart></ResponsiveContainer>
      </Grafico>
      <Grafico titulo="Receita por linha de serviço" hidden={hidden} vazio={!receitas_categoria.length}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={receitas_categoria} layout="vertical" margin={{ right: 12, left: 0 }}>
          <XAxis type="number" tickFormatter={compactMoney} tick={{ fill: colors.gray, fontSize: 10 }} /><YAxis type="category" dataKey="nome" width={115} tick={{ fill: colors.gray, fontSize: 10 }} tickFormatter={v => v.length > 19 ? `${v.slice(0, 18)}…` : v} />
          <Tooltip contentStyle={tooltipStyle} formatter={moneyTooltip} /><Bar maxBarSize={18} dataKey="total" name="Total" fill={colors.green} radius={[0, 3, 3, 0]} />
        </BarChart></ResponsiveContainer>
      </Grafico>
      <Grafico titulo="Margem por obra" hidden={hidden} vazio={!margem_obras.length} rodape="≥35% · verde | 20–35% · âmbar | <20% · vermelho">
        <ResponsiveContainer width="100%" height="100%"><BarChart data={margem_obras} layout="vertical" margin={{ right: 12, left: 0 }}>
          <XAxis type="number" tickFormatter={v => `${v}%`} tick={{ fill: colors.gray, fontSize: 10 }} /><YAxis type="category" dataKey="nome" width={115} tick={{ fill: colors.gray, fontSize: 10 }} tickFormatter={v => v.length > 19 ? `${v.slice(0, 18)}…` : v} />
          <Tooltip contentStyle={tooltipStyle} formatter={v => v === null ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`} /><Bar maxBarSize={18} dataKey="margem_pct" name="Margem" radius={[0, 3, 3, 0]}>{margem_obras.map(o => <Cell key={o.obra_id} fill={corMargem(o.margem_pct ?? 0)} />)}</Bar>
        </BarChart></ResponsiveContainer>
      </Grafico>
    </div>
  </div>;
}