import { beforeEach, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ rpc: vi.fn(), insert: vi.fn(), select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(), anexar: vi.fn(), invalidate: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn(), podeCriar: true, role: 'admin' }));
vi.mock('@tanstack/react-query', () => ({ useMutation: (options: unknown) => options, useQueryClient: () => ({ invalidateQueries: m.invalidate }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user' }, empresaId: 'empresa', role: m.role }) }));
vi.mock('@/hooks/useAcoesModulo', () => ({ useAcoesModulo: () => ({ podeCriar: m.podeCriar }) }));
vi.mock('./useFinanceiroMutations', () => ({ useFinanceiroMutations: () => ({ anexarAoRegistro: m.anexar }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: m.rpc, from: () => ({ insert: m.insert, select: m.select }) } }));
vi.mock('sonner', () => ({ toast: { success: m.success, warning: m.warning, error: m.error } }));
import { useNovoLancamento } from './useNovoLancamento';
import type { LancamentoInput } from '../lancamento';
const base: LancamentoInput = { tipo: 'despesa', obraId: 'obra', descricao: 'Compra', valor: 100, data: '2026-12-29', condicao: 'parcelado', grupoId: 'grupo', chaveEnvio: 'chave', forma: 'pix', categoria: { id: 'cat', codigo: 'materiais', nome: 'Materiais', grupo: 'custo_direto', tipo: 'despesa', ordem: 1, ativo: true }, parcelas: [{ valor: 40, data_vencimento: '2027-01-01' }, { valor: 60, data_vencimento: '2027-02-01' }] };
const options = () => useNovoLancamento() as unknown as { mutationFn: (v: unknown) => Promise<any>; onSuccess: (v: any) => void };
beforeEach(() => { vi.clearAllMocks(); m.podeCriar = true; m.role = 'admin'; m.insert.mockReturnValue({ select: m.select }); m.select.mockResolvedValue({ data: [{ id: 'segundo', grupo_numero: 2 }, { id: 'primeiro', grupo_numero: 1 }], error: null }); m.anexar.mockResolvedValue(false); m.rpc.mockResolvedValue({ data: 'receita', error: null }); });
it('insere todas as despesas em uma única operação e anexa ao primeiro lançamento', async () => {
 const arquivo = {} as File; const r = await options().mutationFn({ input: base, centroNome: 'Obra', anexoFile: arquivo, tipoAnexo: 'boleto' });
 expect(m.insert).toHaveBeenCalledTimes(1); expect(m.insert.mock.calls[0][0]).toHaveLength(2); expect(m.anexar).toHaveBeenCalledWith('primeiro', 'despesa', arquivo, 'boleto'); expect(r.quantidade).toBe(2);
});
it('UNIQUE de grupo recupera lançamento já criado sem reenviar insert', async () => {
 m.select.mockResolvedValueOnce({ data: null, error: { code: '23505' } }); m.select.mockReturnValueOnce({ eq: m.eq }); m.eq.mockReturnValue({ eq: m.eq, maybeSingle: m.maybeSingle }); m.maybeSingle.mockResolvedValue({ data: { id: 'existente' }, error: null });
 await options().mutationFn({ input: base, centroNome: 'Obra' }); expect(m.insert).toHaveBeenCalledTimes(1); expect(m.eq).toHaveBeenCalledWith('grupo_id', 'grupo'); expect(m.anexar).toHaveBeenCalledWith('existente', 'despesa', undefined, undefined);
});
it('falha de insert não é tratada como sucesso', async () => {
 m.select.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'Negado' } }); await expect(options().mutationFn({ input: base, centroNome: 'Obra' })).rejects.toMatchObject({ code: '42501' }); expect(m.anexar).not.toHaveBeenCalled();
});
it('receita sempre usa RPC com chave, categoria e recebimento', async () => {
 const input = { ...base, tipo: 'receita', condicao: 'avista', categoria: { ...base.categoria, tipo: 'receita' }, jaRecebido: true, recebidaEm: '2026-12-29' };
 await options().mutationFn({ input, centroNome: 'Obra' }); expect(m.rpc).toHaveBeenCalledWith('criar_receita_com_parcelas', expect.objectContaining({ _chave_envio: 'chave', _categoria_id: 'cat', _recebida_em: '2026-12-29', _forma_recebimento: 'pix' })); expect(m.insert).not.toHaveBeenCalled();
});
it.each(['trabalhador', 'cliente', 'sindico'])('perfil %s não grava', async role => { m.role = role; await expect(options().mutationFn({ input: base, centroNome: 'Obra' })).rejects.toThrow('Sem permissão'); expect(m.insert).not.toHaveBeenCalled(); });
it('sem permissão de criar não grava', async () => { m.podeCriar = false; await expect(options().mutationFn({ input: base, centroNome: 'Obra' })).rejects.toThrow('Sem permissão'); expect(m.insert).not.toHaveBeenCalled(); });
it('sucesso atualiza Financeiro, Visão Geral e Dashboard e preserva aviso de anexo', () => {
 options().onSuccess({ quantidade: 2, centroNome: 'Obra', anexoFalhou: true, tipo: 'despesa' }); expect(m.success).toHaveBeenCalledWith('2 lançamento(s) criado(s) em Obra'); expect(m.warning).toHaveBeenCalledWith('Despesa salva, mas o anexo não foi enviado. Abra o registro e anexe novamente.');
 for (const key of [['receitas'], ['despesas'], ['financeiro-visao-geral'], ['dashboard', 'user', 'admin']]) expect(m.invalidate).toHaveBeenCalledWith({ queryKey: key });
});
