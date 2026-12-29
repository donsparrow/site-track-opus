import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAcoesModulo } from '@/hooks/useAcoesModulo';
import { toast } from 'sonner';
import { financeiroPrefixes } from '../queryKeys';
import { pagamentoDespesa } from '../utils';

export function usePagamentoDespesa() {
  const qc = useQueryClient();
  const { podeEditar } = useAcoesModulo('financeiro');
  return useMutation({
    mutationFn: async (input: { id: string; acao: 'pagar'; data: string; forma: string } | { id: string; acao: 'desfazer' }) => {
      if (!podeEditar) throw new Error('Você não tem permissão para editar o Financeiro.');
      const values = input.acao === 'pagar' ? pagamentoDespesa(input.data, input.forma)
        : { status: 'pendente', data_pagamento: null };
      const { error } = await supabase.from('despesas').update(values).eq('id', input.id)
        .eq('status', input.acao === 'pagar' ? 'pendente' : 'pago').select('id').single();
      if (error) throw error;
    },
    onSuccess: async (_, input) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: financeiroPrefixes.visaoGeral }),
        qc.invalidateQueries({ queryKey: financeiroPrefixes.relatorios }),
        qc.invalidateQueries({ queryKey: financeiroPrefixes.despesas }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      toast.success(input.acao === 'pagar' ? 'Pagamento registrado!' : 'Pagamento desfeito!');
    },
    onError: (error) => toast.error(error.message || 'Não foi possível atualizar o pagamento. Tente novamente.'),
  });
}
