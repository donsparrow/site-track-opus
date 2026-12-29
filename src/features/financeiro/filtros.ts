import { hojeLocal } from '@/lib/dataLocal';

export type PeriodoFinanceiro = 'mes_atual' | 'mes_anterior' | 'tres_meses' | 'ano_atual' | 'personalizado';
export interface FiltrosFinanceiros { periodo: PeriodoFinanceiro; centro: string; inicio: string; fim: string }
export const PERIODOS = [
  ['mes_atual', 'Mês atual'], ['mes_anterior', 'Mês anterior'], ['tres_meses', 'Últimos 3 meses'],
  ['ano_atual', 'Ano atual'], ['personalizado', 'Personalizado'],
] as const;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function periodoFinanceiro(periodo: PeriodoFinanceiro, hoje = hojeLocal(), inicio = '', fim = '') {
  if (periodo === 'personalizado') return { inicio, fim };
  const [ano, mes] = hoje.split('-').map(Number);
  const primeiro = periodo === 'ano_atual' ? new Date(ano, 0, 1)
    : new Date(ano, mes - (periodo === 'mes_anterior' ? 2 : periodo === 'tres_meses' ? 3 : 1), 1);
  const ultimo = periodo === 'mes_anterior' ? new Date(ano, mes - 1, 0)
    : periodo === 'ano_atual' ? new Date(ano, 11, 31) : new Date(ano, mes, 0);
  return { inicio: iso(primeiro), fim: iso(ultimo) };
}
export function centroValido(centro: unknown): centro is string {
  return typeof centro === 'string' && (['todos', 'administrativo'].includes(centro) || /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(centro));
}
export function lerFiltrosFinanceiros(userId: string): FiltrosFinanceiros {
  const padrao: FiltrosFinanceiros = { periodo: 'mes_atual', centro: 'todos', ...periodoFinanceiro('mes_atual') };
  try {
    const salvo = JSON.parse(localStorage.getItem(`financeiro-filtros:${userId}`) || 'null');
    if (!salvo || !PERIODOS.some(([id]) => id === salvo.periodo) || !centroValido(salvo.centro)) return padrao;
    if (salvo.periodo === 'personalizado' && (!/^\d{4}-\d{2}-\d{2}$/.test(salvo.inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(salvo.fim) || salvo.inicio > salvo.fim)) return padrao;
    return { ...padrao, ...salvo };
  } catch { return padrao; }
}
export function salvarFiltrosFinanceiros(userId: string, filtros: FiltrosFinanceiros) {
  try { localStorage.setItem(`financeiro-filtros:${userId}`, JSON.stringify(filtros)); } catch { /* preferência opcional */ }
}
export function aplicarCentro<T>(query: T, centro: string, ids: string[], coluna = 'obra_id', tabela?: string): T {
  const q = query as T & {
    is: (coluna: string, valor: null) => T;
    eq: (coluna: string, valor: string) => T;
    or: (filtro: string, options?: { referencedTable: string }) => T;
  };
  if (centro === 'administrativo') return q.is(coluna, null);
  if (centro !== 'todos' && centro !== 'all') return q.eq(coluna, centro);
  const campo = tabela ? coluna.split('.').pop()! : coluna;
  if (!ids.length) return q.is(coluna, null);
  return q.or(`${campo}.is.null,${campo}.in.(${ids.join(',')})`, tabela ? { referencedTable: tabela } : undefined);
}
export const nomeCentro = (obraId: string | null, nome?: string | null) => obraId === null ? 'J&A Administrativo' : nome || '—';
export const podeAcessarFinanceiro = (role: string | null) => role === 'admin' || role === 'super_admin';
