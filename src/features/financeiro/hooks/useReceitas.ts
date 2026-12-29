import { aplicarCentro } from '../filtros';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { financeiroKeys } from '../queryKeys';
import type { ObraOption, ReceitaComObra } from '../types';
import { useFinanceiroScope } from './useObrasFinanceiro';

interface Options {
  /** 'all' ou o id da obra selecionada no filtro. */
  filterObra: string;
  /** Obras já filtradas pelas permissões do usuário. */
  obras: ObraOption[];
  obrasReady: boolean;
  enabled?: boolean;
}

export function useReceitas({ filterObra, obras, obrasReady, enabled = true }: Options) {
  const { empresaId, user, role, obrasFilterLoading } = useFinanceiroScope();
  const allowedObraIds = obras.map((o) => o.id);

  const query = useQuery({
    queryKey: [...financeiroKeys.receitas(empresaId, filterObra), allowedObraIds, user?.id, role],
    enabled: enabled && !!user && !obrasFilterLoading && obrasReady,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<ReceitaComObra[]> => {
      const rows: ReceitaComObra[] = [];
      let offset = 0;
      for (;;) {
        let q = supabase.from('receitas').select('id, obra_id, empresa_id, descricao, valor_total, forma_pagamento, numero_parcelas, observacoes, created_at, updated_at, anexo, chave_envio, categoria_id, cliente_nome, cliente_documento, obras(nome), parcelas(valor)')
          .order('created_at', { ascending: false }).order('id').range(offset, offset + 499);
        q = aplicarCentro(q, filterObra, allowedObraIds);
        const { data, error } = await q;
        if (error) throw error;
        if (!data?.length) break;
        rows.push(...data as unknown as ReceitaComObra[]);
        offset += data.length;
      }
      return rows;
    },
  });

  return { ...query, receitas: query.data ?? [] };
}
