import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ invalidate: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useMutation: (options: unknown) => options, useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));
import { useFinanceiroMutations } from './useFinanceiroMutations';
beforeEach(() => vi.clearAllMocks());
it.each(['criarReceita', 'editarReceita', 'excluirReceita', 'editarParcela', 'editarRecebivel', 'ajustarTotalReceita', 'excluirParcela', 'criarParcelaSaldo', 'criarDespesa', 'editarDespesa', 'excluirDespesa'])('%s atualiza a Visão Geral junto das listas', name => {
  const mutations = useFinanceiroMutations() as unknown as Record<string, { onSuccess: (result?: boolean) => void }>;
  mutations[name].onSuccess(false);
  expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['financeiro-visao-geral'] });
});
it('receber parcela atualiza a Visão Geral ao concluir', () => {
  const m = useFinanceiroMutations().receberParcela as unknown as { onSettled: () => void };
  m.onSettled(); expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['financeiro-visao-geral'] });
});
it.each(['editarRecebivel', 'ajustarTotalReceita'] as const)('%s atualiza relatórios e Dashboard', name => {
 const m = useFinanceiroMutations()[name] as unknown as { onSuccess: () => void };
 m.onSuccess();
 for (const key of ['dashboard', 'financeiro-relatorios', 'parcelas', 'receitas']) expect(mocks.invalidate).toHaveBeenCalledWith({queryKey:[key]});
});
