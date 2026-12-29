import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useAcoesModulo } from '@/hooks/useAcoesModulo';
import { supabase } from '@/integrations/supabase/client';
import { queryKeys } from '@/lib/queryKeys';
import { financeiroPrefixes } from '../queryKeys';
import { prepararLancamento, type LancamentoInput } from '../lancamento';
import { useFinanceiroMutations } from './useFinanceiroMutations';
export function useNovoLancamento() {
  const { user, role, empresaId } = useAuth();
  const { podeCriar } = useAcoesModulo('financeiro');
  const qc = useQueryClient();
  const { anexarAoRegistro } = useFinanceiroMutations();
  return useMutation({ mutationFn: async ({ input, centroNome, anexoFile, tipoAnexo }: { input: LancamentoInput; centroNome: string; anexoFile?: File | null; tipoAnexo?: string }) => {
    if (!podeCriar || !user || !empresaId || !['admin', 'super_admin'].includes(role)) throw new Error('Sem permissão para criar lançamentos no Financeiro.');
    const plano = prepararLancamento(input, empresaId);
    let registroId: string;
    if (plano.tipo === 'receita') {
      const { data, error } = await supabase.rpc('criar_receita_com_parcelas', plano.rpc);
      if (error) throw error; if (!data) throw new Error('Não foi possível confirmar a receita criada.'); registroId = data;
    } else {
      const { data, error } = await supabase.from('despesas').insert(plano.despesas).select('id, grupo_numero');
      if (error) {
        if (error.code !== '23505' || input.condicao === 'avista') throw error;
        const { data: existente, error: consultaErro } = await supabase.from('despesas').select('id').eq('grupo_id', input.grupoId).eq('grupo_numero', 1).maybeSingle();
        if (consultaErro || !existente) throw consultaErro ?? error;
        registroId = existente.id;
      } else {
        registroId = data?.find(d => d.grupo_numero === 1)?.id ?? data?.[0]?.id;
        if (!registroId) throw new Error('Não foi possível confirmar a despesa criada.');
      }
    }
    const anexoFalhou = await anexarAoRegistro(registroId, plano.tipo, anexoFile, tipoAnexo);
    return { quantidade: plano.quantidade, centroNome, anexoFalhou, tipo: plano.tipo };
  }, onSuccess: ({ quantidade, centroNome, anexoFalhou, tipo }) => {
    toast.success(`${quantidade} lançamento(s) criado(s) em ${centroNome}`);
    if (anexoFalhou) toast.warning(`${tipo === 'receita' ? 'Receita' : 'Despesa'} salva, mas o anexo não foi enviado. Abra o registro e anexe novamente.`);
    [financeiroPrefixes.receitas, financeiroPrefixes.despesas, financeiroPrefixes.parcelas, financeiroPrefixes.parcelasRecebidas, financeiroPrefixes.visaoGeral, financeiroPrefixes.relatorios, financeiroPrefixes.anexos, ['parcelas-em-aberto-financeiro']].forEach(queryKey => { void qc.invalidateQueries({ queryKey }); });
    void qc.invalidateQueries({ queryKey: queryKeys.dashboard(user?.id ?? '', role) });
  }, onError: (error: { message?: string }) => toast.error(error.message || 'Não foi possível salvar. Verifique a conexão e tente novamente.') });
}
