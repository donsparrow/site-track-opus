import { afterEach, expect, it, vi } from 'vitest';
import { aplicarCentro, lerFiltrosFinanceiros, periodoFinanceiro, podeAcessarFinanceiro, salvarFiltrosFinanceiros } from './filtros';
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
it.each([
  ['mes_atual', '2026-12-01', '2026-12-31'],
  ['mes_anterior', '2026-11-01', '2026-11-30'],
  ['tres_meses', '2026-10-01', '2026-12-31'],
  ['ano_atual', '2026-01-01', '2026-12-31'],
] as const)('%s usa os limites do calendário', (periodo, inicio, fim) => {
  expect(periodoFinanceiro(periodo, '2026-12-29')).toEqual({ inicio, fim });
});
it('três meses cruza o ano e mês anterior respeita fevereiro bissexto', () => {
  expect(periodoFinanceiro('tres_meses', '2027-01-05')).toEqual({ inicio: '2026-11-01', fim: '2027-01-31' });
  expect(periodoFinanceiro('mes_anterior', '2028-03-01')).toEqual({ inicio: '2028-02-01', fim: '2028-02-29' });
});
it('período padrão usa o dia de Brasília após meia-noite UTC', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2027-01-01T01:30:00Z'));
  expect(periodoFinanceiro('mes_atual')).toEqual({ inicio: '2026-12-01', fim: '2026-12-31' });
});
it('personalizado preserva as duas datas escolhidas', () => {
  expect(periodoFinanceiro('personalizado', '2026-12-29', '2026-10-15', '2026-11-20')).toEqual({ inicio: '2026-10-15', fim: '2026-11-20' });
});
it('todos inclui obras permitidas e avulsos; administrativo não depende de haver obras', () => {
  const q = { eq: vi.fn(), is: vi.fn(), or: vi.fn() };
  aplicarCentro(q, 'todos', ['obra1']); expect(q.or).toHaveBeenCalledWith('obra_id.is.null,obra_id.in.(obra1)', undefined);
  aplicarCentro(q, 'todos', []); expect(q.is).toHaveBeenCalledWith('obra_id', null);
  aplicarCentro(q, 'administrativo', ['obra1']); expect(q.is).toHaveBeenCalledWith('obra_id', null);
  aplicarCentro(q, 'obra1', ['obra1']); expect(q.eq).toHaveBeenCalledWith('obra_id', 'obra1');
  aplicarCentro(q, 'todos', ['obra1'], 'receitas.obra_id', 'receitas');
  expect(q.or).toHaveBeenCalledWith('obra_id.is.null,obra_id.in.(obra1)', { referencedTable: 'receitas' });
});
it('guarda escolhas por usuário e funciona quando o armazenamento é bloqueado', () => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k), setItem: (k: string, v: string) => values.set(k, v) });
  const filtros = { periodo: 'mes_anterior' as const, centro: 'administrativo', inicio: '2026-11-01', fim: '2026-11-30' };
  salvarFiltrosFinanceiros('u1', filtros); expect(lerFiltrosFinanceiros('u1')).toEqual(filtros);
  expect(lerFiltrosFinanceiros('u2').centro).toBe('todos');
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); } });
  expect(() => salvarFiltrosFinanceiros('u1', filtros)).not.toThrow(); expect(lerFiltrosFinanceiros('u1').periodo).toBe('mes_atual');
});
it.each(['trabalhador', 'cliente', 'sindico', null])('não permite Financeiro a %s', role => expect(podeAcessarFinanceiro(role)).toBe(false));
it.each(['admin', 'super_admin'])('permite Financeiro a %s', role => expect(podeAcessarFinanceiro(role)).toBe(true));