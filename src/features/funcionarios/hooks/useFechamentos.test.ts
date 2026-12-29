import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ admin: true, count: 2 as number | null, valor: 100, error: null as unknown, from: vi.fn(), update: vi.fn(), invalidate: vi.fn(), success: vi.fn(), confirm: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useMutation: (options: unknown) => options, useQuery: () => ({}), useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ empresaId: 'e1', isAdmin: mocks.admin }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: vi.fn() } }));
vi.mock('react', () => ({ useState: () => [null, vi.fn()] }));
import { useFechamentosMutations } from './useFechamentos';
const options = () => useFechamentosMutations().reabrir as unknown as { mutationFn: (input: string | { id: string; confirmado: true }) => Promise<{ cancelado: boolean; vinculadas: number }>; onSuccess: (result: { cancelado: boolean; vinculadas: number }) => void };
beforeEach(() => {
  vi.clearAllMocks(); mocks.admin = true; mocks.count = 2; mocks.valor = 100; mocks.error = null;
  vi.stubGlobal('window', { confirm: mocks.confirm }); mocks.confirm.mockReturnValue(true);
  mocks.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  mocks.from.mockImplementation((table: string) => ({
    select: () => ({ eq: () => table === 'despesas' ? Promise.resolve({ count: mocks.count, error: mocks.error }) : ({ single: () => Promise.resolve({ data: { valor_liquido: mocks.valor }, error: null }) }) }),
    update: mocks.update,
  }));
});
it('vínculos existentes reabrem sem aviso e invalidam a visão financeira', async () => {
  const o = options(), result = await o.mutationFn('f1'); o.onSuccess(result);
  expect(mocks.confirm).not.toHaveBeenCalled(); expect(mocks.update).toHaveBeenCalledWith({ status: 'reaberto' });
  expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['financeiro-visao-geral'] });
});
it('legado com líquido positivo exige confirmação e não reabre nem produz sucesso antes dela', async () => {
  mocks.count = 0; mocks.confirm.mockReturnValue(false);
  const o = options(), result = await o.mutationFn('f1'); o.onSuccess(result);
  expect(result.cancelado).toBe(true); expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.success).not.toHaveBeenCalled();
});
it('confirmar legado permite reabrir e líquido zero não requer aviso', async () => {
  mocks.count = 0; await options().mutationFn({ id: 'f1', confirmado: true }); expect(mocks.update).toHaveBeenCalledTimes(1);
  mocks.update.mockClear(); mocks.valor = 0; await options().mutationFn('f2'); expect(mocks.update).toHaveBeenCalledTimes(1);
});
it('falha ou ausência da contagem não é confundida com fechamento antigo', async () => {
  mocks.error = new Error('sem acesso'); await expect(options().mutationFn('f1')).rejects.toThrow('sem acesso');
  mocks.error = null; mocks.count = null; await expect(options().mutationFn('f1')).rejects.toThrow('conferir'); expect(mocks.update).not.toHaveBeenCalled();
});
it('funcionário não consulta nem reabre fechamentos', async () => {
  mocks.admin = false; await expect(options().mutationFn('f1')).rejects.toThrow('Somente'); expect(mocks.from).not.toHaveBeenCalled();
});