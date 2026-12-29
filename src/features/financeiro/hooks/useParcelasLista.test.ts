import { beforeEach, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ select: vi.fn(), order: vi.fn(), range: vi.fn(), is: vi.fn(), eq: vi.fn(), or: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useQuery: (o: unknown) => o, keepPreviousData: (v: unknown) => v }));
vi.mock('./useObrasFinanceiro', () => ({ useFinanceiroScope: () => ({ user: { id: 'u' }, role: 'admin', empresaId: 'e', obrasFilterLoading: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: m.select }) } }));
import { useParcelasLista } from './useParcelasLista';
beforeEach(() => { vi.clearAllMocks(); const q = { order: m.order, range: m.range, is: m.is, eq: m.eq, or: m.or, then: (resolve: (v: unknown) => void) => resolve(m.range.mock.results.at(-1)?.value) }; [m.select, m.order, m.is, m.eq, m.or].forEach(fn => fn.mockReturnValue(q)); m.range.mockReturnValue(q); });
it('pagina em blocos de 500 e continua após resposta curta até vazio', async () => {
 const responses = [{ data: [{ id: 'p1' }, { id: 'p2' }], error: null }, { data: [{ id: 'p3' }], error: null }, { data: [], error: null }];
 const q = { order: m.order, range: m.range, is: m.is, eq: m.eq, or: m.or, then: (resolve: (v: unknown) => void) => resolve(responses.shift()) };
 [m.select, m.order, m.range, m.is, m.eq, m.or].forEach(fn => fn.mockReturnValue(q));
 const o = useParcelasLista({ filterObra: 'administrativo', obras: [], obrasReady: true }) as unknown as { queryFn: () => Promise<any[]>; queryKey: unknown[] };
 expect(await o.queryFn()).toEqual([{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }]);
 expect(m.range.mock.calls).toEqual([[0,499],[2,501],[3,502]]); expect(m.is).toHaveBeenCalledWith('receitas.obra_id', null); expect(o.queryKey).toContain('u'); expect(o.queryKey).toContain('admin');
});
it('falha em uma página não entrega uma lista incompleta', async () => {
 const q = { order: m.order, range: m.range, is: m.is, eq: m.eq, or: m.or, then: (resolve: (v: unknown) => void) => resolve({ data: null, error: new Error('Falha') }) };
 [m.select, m.order, m.range, m.is, m.eq, m.or].forEach(fn => fn.mockReturnValue(q));
 const o = useParcelasLista({ filterObra: 'obra', obras: [{ id: 'obra', nome: 'Obra' }], obrasReady: true }) as unknown as { queryFn: () => Promise<any[]> };
 await expect(o.queryFn()).rejects.toThrow('Falha'); expect(m.eq).toHaveBeenCalledWith('receitas.obra_id', 'obra');
});
