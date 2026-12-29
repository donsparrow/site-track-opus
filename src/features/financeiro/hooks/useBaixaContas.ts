import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAcoesModulo } from '@/hooks/useAcoesModulo';
import { hojeLocal } from '@/lib/dataLocal';
import { financeiroPrefixes } from '../queryKeys';
import { pagamentoDespesa } from '../utils';
export function validarBaixa(tipo: 'receita' | 'despesa', ids: string[], data: string, forma: string) {
  if (!ids.length) throw new Error('Selecione lançamentos em aberto.');
  if (!data || !forma) throw new Error('Informe a data e a forma.');
  if (tipo === 'receita' && data > hojeLocal()) throw new Error('A data do recebimento não pode ser futura.');
  return tipo === 'despesa' ? pagamentoDespesa(data, forma) : { status: 'recebido', data_recebimento: data, forma_pagamento: forma };
}
export function useBaixaContas() {
  const qc = useQueryClient(); const { podeEditar } = useAcoesModulo('financeiro');
  const invalidar = () => Promise.all([financeiroPrefixes.parcelas, financeiroPrefixes.parcelasRecebidas, financeiroPrefixes.receitas, financeiroPrefixes.despesas, financeiroPrefixes.visaoGeral, financeiroPrefixes.relatorios, ['dashboard'], ['parcelas-em-aberto-financeiro']].map(queryKey => qc.invalidateQueries({ queryKey })));
  const baixar = useMutation({ mutationFn: async (input: { tipo: 'receita' | 'despesa'; ids: string[]; data: string; forma: string }) => {
    if (!podeEditar) throw new Error('Sem permissão para editar o Financeiro.');
    const values = validarBaixa(input.tipo, input.ids, input.data, input.forma);
    const ids = [...new Set(input.ids)];
    // Uma atualização por lote; filtros preservam baixas realizadas por outra sessão.
    let q = supabase.from(input.tipo === 'receita' ? 'parcelas' : 'despesas').update(values).in('id', ids);
    q = input.tipo === 'receita' ? q.is('data_recebimento', null) : q.eq('status', 'pendente');
    const { data, error } = await q.select('id'); if (error) throw error;
    if (!data?.length) throw new Error('Nenhum lançamento em aberto foi atualizado. Atualize a lista.');
    return { quantidade: data.length, solicitadas: ids.length };
  }, onSuccess: ({ quantidade, solicitadas }) => { toast.success(`${quantidade} lançamento(s) baixado(s).`); if (quantidade < solicitadas) toast.warning('Alguns lançamentos já foram baixados ou não estão disponíveis. Confira a lista.'); }, onError: (e) => toast.error(e.message), onSettled: invalidar });
  const encerrar = useMutation({ mutationFn: async ({ grupoId, data }: { grupoId: string; data: string }) => {
    if (!podeEditar) throw new Error('Sem permissão para editar o Financeiro.');
    if (!grupoId || !data) throw new Error('Informe a data de encerramento.');
    const { data: quantidade, error } = await supabase.rpc('encerrar_recorrencia_despesa', { _grupo_id: grupoId, _a_partir: data }); if (error) throw error; return quantidade;
  }, onSuccess: n => toast.success(`${n} despesa(s) pendente(s) removida(s).`), onError: e => toast.error(e.message), onSettled: invalidar });
  return { baixar, encerrar };
}
