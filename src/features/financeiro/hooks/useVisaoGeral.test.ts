import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ role: 'admin' as string | null, rpc: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useQuery: (options: unknown) => options, keepPreviousData: (data: unknown) => data }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' }, role: mocks.role }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
import { useVisaoGeral } from './useVisaoGeral';
const options = (inicio = '2026-12-01', fim = '2026-12-31', centro = 'todos') => useVisaoGeral(inicio, fim, centro) as unknown as { queryKey: unknown[]; enabled: boolean; queryFn: () => Promise<unknown> };
beforeEach(() => { vi.clearAllMocks(); mocks.role = 'admin'; mocks.rpc.mockResolvedValue({ data: { kpis: { recebido: 100 } }, error: null }); });
it('consulta somente a RPC com período e centro; cache inclui usuário e perfil', async () => {
  const o = options('2026-11-01', '2026-11-30', 'administrativo');
  expect(await o.queryFn()).toEqual({ kpis: { recebido: 100 } });
  expect(mocks.rpc).toHaveBeenCalledWith('financeiro_visao_geral', { _inicio: '2026-11-01', _fim: '2026-11-30', _centro: 'administrativo' });
  expect(o.queryKey).toEqual(['financeiro-visao-geral', 'u1', 'admin', '2026-11-01', '2026-11-30', 'administrativo']);
});
it('não dispara para funcionário ou período inválido', () => {
  mocks.role = 'trabalhador'; expect(options().enabled).toBe(false);
  mocks.role = 'admin'; expect(options('2026-12-31', '2026-12-01').enabled).toBe(false);
  expect(options('', '').enabled).toBe(false);
});
it('propaga falhas em vez de apresentar totais zero', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: new Error('sem acesso') });
  await expect(options().queryFn()).rejects.toThrow('sem acesso');
});