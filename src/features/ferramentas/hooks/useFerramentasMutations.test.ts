import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(), insert: vi.fn(), select: vi.fn(), eq: vi.fn(), single: vi.fn(),
  update: vi.fn(), historico: vi.fn(), invalidate: vi.fn(), success: vi.fn(), error: vi.fn(),
}));
vi.mock('@tanstack/react-query', () => ({
  useMutation: (options: unknown) => options,
  useQueryClient: () => ({ invalidateQueries: mocks.invalidate }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }));
import { useFerramentasMutations } from './useFerramentasMutations';

const options = () => useFerramentasMutations().registrarManutencao as unknown as {
  mutationFn: (input: unknown) => Promise<void>;
  onSuccess: () => void;
};
const input = {
  ferramenta: { id: 'f1', nome: 'Furadeira', obra_id: 'o1' },
  empresaId: 'e1', data: '2026-12-29', valor: '125', local: 'Oficina', anexo: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  const chain = { select: mocks.select, eq: mocks.eq, single: mocks.single };
  mocks.insert.mockReturnValue(chain);
  mocks.select.mockReturnValue(chain);
  mocks.eq.mockReturnValue(chain);
  mocks.single.mockResolvedValueOnce({ data: { id: 'm1' }, error: null })
    .mockResolvedValueOnce({ data: { id: 'm1', despesa_id: 'd1' }, error: null });
  mocks.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  mocks.historico.mockResolvedValue({ error: null });
  mocks.from.mockImplementation((table: string) => {
    if (table === 'manutencao_ferramentas') return { insert: mocks.insert, select: mocks.select };
    if (table === 'ferramentas') return { update: mocks.update };
    if (table === 'ferramentas_historico') return { insert: mocks.historico };
    throw new Error('Sem permissão para consultar o Financeiro');
  });
});

it('conclui a manutenção pelo vínculo confirmado, sem consultar o Financeiro', async () => {
  await options().mutationFn(input);
  expect(mocks.from).not.toHaveBeenCalledWith('despesas');
  expect(mocks.select).toHaveBeenCalledWith('id, despesa_id');
  expect(mocks.eq).toHaveBeenCalledWith('id', 'm1');
  expect(mocks.update).toHaveBeenCalledWith({ ultima_manutencao: input.data, status: 'manutencao' });
  expect(mocks.historico).toHaveBeenCalledWith(expect.objectContaining({
    ferramenta_id: 'f1', tipo_evento: 'manutencao', obra_id: 'o1', empresa_id: 'e1',
  }));
  expect(mocks.insert).toHaveBeenCalledTimes(1);
});

it.each([
  { data: { id: 'm1', despesa_id: null }, error: null },
  { data: null, error: { message: 'Falha na confirmação' } },
])('não prossegue sem confirmação do vínculo: %j', async (response) => {
  mocks.single.mockReset().mockResolvedValueOnce({ data: { id: 'm1' }, error: null })
    .mockResolvedValueOnce(response);
  await expect(options().mutationFn(input)).rejects.toThrow('__DESPESA_NAO_CONFIRMADA__');
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.historico).not.toHaveBeenCalled();
  expect(mocks.from).not.toHaveBeenCalledWith('despesas');
});

it('mantém a mensagem de sucesso e atualização das listas afetadas', () => {
  options().onSuccess();
  expect(mocks.success).toHaveBeenCalledWith('Manutenção registrada e despesa vinculada com sucesso');
  expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['ferramentas'] });
  expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['ferramentas-historico'] });
  expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['despesas'] });
});