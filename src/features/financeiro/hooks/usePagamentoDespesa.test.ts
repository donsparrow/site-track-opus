import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ podeEditar: true, update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn(), invalidate: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useMutation: (options: unknown) => options, useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock('@/hooks/useAcoesModulo', () => ({ useAcoesModulo: () => ({ podeEditar: mocks.podeEditar }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ update: mocks.update }) } }));
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }));
import { usePagamentoDespesa } from './usePagamentoDespesa';
const options = () => usePagamentoDespesa() as unknown as {
 mutationFn: (input: unknown) => Promise<void>; onSuccess: (data: unknown, input: { acao: string }) => Promise<void>; onError: (error: Error) => void;
};
beforeEach(() => {
 vi.clearAllMocks(); mocks.podeEditar = true;
 mocks.update.mockReturnValue({ eq: mocks.eq }); mocks.eq.mockReturnValue({ eq: mocks.eq, select: mocks.select });
 mocks.select.mockReturnValue({ single: mocks.single }); mocks.single.mockResolvedValue({ error: null }); mocks.invalidate.mockResolvedValue(undefined);
});
it('pagar envia status, data e forma e exige despesa pendente', async () => {
 await options().mutationFn({ id: 'd1', acao: 'pagar', data: '2026-12-29', forma: 'pix' });
 expect(mocks.update).toHaveBeenCalledWith({ status: 'pago', data_pagamento: '2026-12-29', forma_pagamento: 'pix' });
 expect(mocks.eq).toHaveBeenCalledWith('id', 'd1'); expect(mocks.eq).toHaveBeenCalledWith('status', 'pendente');
});
it('desfazer limpa a data sem alterar forma ou demais dados', async () => {
 await options().mutationFn({ id: 'd1', acao: 'desfazer' });
 expect(mocks.update).toHaveBeenCalledWith({ status: 'pendente', data_pagamento: null });
 expect(mocks.eq).toHaveBeenCalledWith('status', 'pago');
});
it('sem editar Financeiro não envia atualização', async () => {
 mocks.podeEditar = false;
 await expect(options().mutationFn({ id: 'd1', acao: 'desfazer' })).rejects.toThrow('permissão');
 expect(mocks.update).not.toHaveBeenCalled();
});
it('uma resposta sem registro atualizado não produz sucesso', async () => {
 mocks.single.mockResolvedValue({ error: new Error('Nenhum registro atualizado') });
 await expect(options().mutationFn({ id: 'd1', acao: 'desfazer' })).rejects.toThrow('Nenhum registro');
 expect(mocks.success).not.toHaveBeenCalled();
});
it('pagar e desfazer invalidam a Visão Geral, despesas do Financeiro e Dashboard', async () => {
 for (const acao of ['pagar', 'desfazer']) await options().onSuccess(undefined, { acao });
 expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['despesas'] });
 expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
 expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['financeiro-visao-geral'] });
 expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['financeiro-relatorios'] });
 expect(mocks.invalidate).toHaveBeenCalledTimes(8);
});
