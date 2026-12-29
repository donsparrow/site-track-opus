import { aplicarCentro, nomeCentro } from '../filtros';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { financeiroKeys } from '../queryKeys';
import type { ObraOption, Parcela, ParcelaComReceita, ParcelaRecebidaExtrato } from '../types';
import { useFinanceiroScope } from './useObrasFinanceiro';

/** Parcelas de uma receita expandida na tabela. */
export function useParcelas(receitaId: string | null) {
  const query = useQuery({
    queryKey: financeiroKeys.parcelas(receitaId),
    enabled: !!receitaId,
    queryFn: async (): Promise<Parcela[]> => {
      const { data, error } = await supabase
        .from('parcelas')
        .select('*')
        .eq('receita_id', receitaId as string)
        .order('numero_parcela');
      if (error) throw error;
      return (data || []) as Parcela[];
    },
  });

  return { ...query, parcelas: query.data ?? [] };
}

interface RecebidasOptions {
  filterObra: string;
  obras: ObraOption[];
  obrasReady: boolean;
  enabled?: boolean;
}

/** Parcelas já recebidas, usadas no Extrato. */
export function useParcelasRecebidas({ filterObra, obras, obrasReady, enabled = true }: RecebidasOptions) {
  const { empresaId, user, role, obrasFilterLoading } = useFinanceiroScope();
  const allowedObraIds = obras.map((o) => o.id);

  const query = useQuery({
    queryKey: [...financeiroKeys.parcelasRecebidas(empresaId, filterObra), allowedObraIds, user?.id, role],
    enabled: enabled && !!user && !obrasFilterLoading && obrasReady,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<ParcelaRecebidaExtrato[]> => {
      const rows: ParcelaComReceita[] = [];
      let offset = 0;
      for (;;) {
        let q = supabase.from('parcelas')
          .select('id, valor, data_recebimento, receitas!inner(descricao, obra_id, cliente_nome, obras(nome))')
          .not('data_recebimento', 'is', null).order('data_recebimento').order('id').range(offset, offset + 499);
        q = aplicarCentro(q, filterObra, allowedObraIds, 'receitas.obra_id', 'receitas');
        const { data, error } = await q;
        if (error) throw error;
        if (!data?.length) break;
        rows.push(...data as unknown as ParcelaComReceita[]);
        offset += data.length;
      }
      return rows.filter(p => !!p.receitas).map(p => ({
        id: p.id, valor: Number(p.valor), data_recebimento: p.data_recebimento as string,
        receita_descricao: `${p.receitas?.descricao || '—'}${p.receitas?.obra_id === null && p.receitas?.cliente_nome ? ` · ${p.receitas.cliente_nome}` : ''}`,
        obra_nome: nomeCentro(p.receitas!.obra_id, p.receitas?.obras?.nome),
      }));
    },
  });

  return { ...query, parcelasRecebidas: query.data ?? [] };
}
