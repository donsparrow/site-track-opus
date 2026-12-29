export interface MovimentoCaixa { data: string; tipo: 'entrada' | 'saida'; previsto: boolean; descricao: string; centro: string; cliente: string | null; categoria: string; valor: number; origem: string; origem_id: string }
export interface FluxoCaixaData { saldo_inicial: number; movimentos: MovimentoCaixa[] }
export interface DreLinha { mes: string; grupo: string; categoria_id: string; categoria_nome: string; ordem: number; total: number }
export interface DreData { ano: number; regime: string; linhas: DreLinha[] }
export interface RentabilidadeObra { obra_id: string; nome: string; status: string; contrato: number; contrato_informado: boolean; recebido: number; a_receber: number; faturado: number; diarias: number; materiais: number; outros_custos: number; custos_diretos: number; resultado: number; margem_pct: number | null; custo_sobre_contrato_pct: number | null }
const centavos = (v: number) => Math.round(Number(v) * 100);
export function calcularFluxo(data: FluxoCaixaData) {
  let saldo = centavos(data.saldo_inicial), entradas = 0, saidas = 0, entradasPrevistas = 0, saidasPrevistas = 0;
  const movimentos = [...data.movimentos].sort((a,b) => a.data.localeCompare(b.data) || Number(a.previsto)-Number(b.previsto) || a.tipo.localeCompare(b.tipo) || a.origem_id.localeCompare(b.origem_id));
  const linhas = movimentos.map(m => {
    const valor = centavos(m.valor);
    if (m.previsto) { if (m.tipo === 'entrada') entradasPrevistas += valor; else saidasPrevistas += valor; }
    else { if (m.tipo === 'entrada') entradas += valor; else saidas += valor; }
    saldo += m.tipo === 'entrada' ? valor : -valor;
    return { ...m, saldo: saldo / 100 };
  });
  const realizado = centavos(data.saldo_inicial) + entradas - saidas;
  return { linhas, entradas: entradas/100, saidas: saidas/100, entradasPrevistas: entradasPrevistas/100, saidasPrevistas: saidasPrevistas/100, realizado: realizado/100, previsto: saldo/100 };
}
export const MESES_DRE = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
export interface DreRow { id: string; nome: string; meses: number[]; total: number; pct: number | null; grupo?: string; categoria?: boolean; resultado?: boolean; destaque?: boolean }
export function construirDre(linhas: DreLinha[]): DreRow[] {
  const grupos = ['receita','imposto','custo_direto','despesa_fixa','investimento'];
  const valores = Object.fromEntries(grupos.map(g => [g, Array(12).fill(0)])) as Record<string, number[]>;
  const cats = new Map<string, { nome: string; grupo: string; ordem: number; meses: number[] }>();
  for (const l of linhas) {
    const mes = Number(l.mes.slice(5,7))-1;
    if (!grupos.includes(l.grupo) || mes < 0 || mes > 11) continue;
    const v = centavos(l.total); valores[l.grupo][mes] += v;
    const key = `${l.grupo}:${l.categoria_id}`;
    if (!cats.has(key)) cats.set(key, { nome:l.categoria_nome, grupo:l.grupo, ordem:l.ordem, meses:Array(12).fill(0) });
    cats.get(key)!.meses[mes] += v;
  }
  const receitaTotal = valores.receita.reduce((s,v)=>s+v,0);
  const rows: DreRow[] = [];
  function row(id: string, nome: string, cents: number[], props: Partial<DreRow> = {}) {
    const total = cents.reduce((s,v)=>s+v,0);
    rows.push({ id,nome,meses:cents.map(v=>v/100),total:total/100,pct:receitaTotal === 0 ? null : total/receitaTotal*100,...props });
  }
  function group(g: string,nome: string) {
    const sign = g === 'receita' ? 1 : -1;
    row(g,nome,valores[g].map(v=>v*sign),{grupo:g});
    [...cats].filter(([,c])=>c.grupo===g).sort((a,b)=>a[1].ordem-b[1].ordem || a[1].nome.localeCompare(b[1].nome)).forEach(([id,c])=>row(id,c.nome,c.meses.map(v=>v*sign),{grupo:g,categoria:true}));
  }
  const liquida = valores.receita.map((v,i)=>v-valores.imposto[i]);
  const margem = liquida.map((v,i)=>v-valores.custo_direto[i]);
  const operacional = margem.map((v,i)=>v-valores.despesa_fixa[i]);
  const final = operacional.map((v,i)=>v-valores.investimento[i]);
  group('receita','Receita bruta'); group('imposto','(−) Impostos sobre faturamento'); row('liquida','= Receita líquida',liquida,{resultado:true});
  group('custo_direto','(−) Custos diretos'); row('margem','= Margem de contribuição',margem,{resultado:true,destaque:true});
  group('despesa_fixa','(−) Despesas fixas'); row('operacional','= Resultado operacional',operacional,{resultado:true});
  group('investimento','(−) Investimentos'); row('final','= Resultado final',final,{resultado:true,destaque:true});
  return rows;
}
export function ordenarRentabilidade(obras: RentabilidadeObra[], coluna: 'margem_pct' | 'resultado', asc = true) {
  return [...obras].sort((a,b) => {
    const av=a[coluna], bv=b[coluna];
    if (av === null && bv !== null) return 1; if (bv === null && av !== null) return -1;
    return ((av ?? 0)-(bv ?? 0))*(asc?1:-1) || a.nome.localeCompare(b.nome);
  });
}
export const corMargem = (v: number | null) => v === null ? 'muted' : v >= 35 ? 'success' : v >= 20 ? 'warning' : 'destructive';
