import { aplicarCentro } from '../filtros';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { financeiroKeys } from '../queryKeys';
import type { DespesaComObra, ObraOption } from '../types';
import { useFinanceiroScope } from './useObrasFinanceiro';

interface Options {
  filterObra: string;
  obras: ObraOption[];
  obrasReady: boolean;
  enabled?: boolean;
}

export function useDespesas({ filterObra, obras, obrasReady, enabled = true }: Options) {
  const { empresaId, user, role, obrasFilterLoading } = useFinanceiroScope();
  const allowedObraIds = obras.map((o) => o.id);

  const query = useQuery({
    queryKey: [...financeiroKeys.despesas(empresaId, filterObra), allowedObraIds, user?.id, role],
    enabled: enabled && !!user && !obrasFilterLoading && obrasReady,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<DespesaComObra[]> => {
      const rows: DespesaComObra[] = [];
      let offset = 0;
      for (;;) {
        let q = supabase.from('despesas').select('id, obra_id, empresa_id, tipo, descricao, valor, data, forma_pagamento, anexo, created_at, updated_at, tipo_pagamento, data_vencimento, manutencao_id, categoria_id, status, data_pagamento, fechamento_id, grupo_id, grupo_tipo, grupo_numero, grupo_total, revisao_pendente, obras(nome), financeiro_categorias(nome)')
          .order('data', { ascending: false }).order('id').range(offset, offset + 499);
        q = aplicarCentro(q, filterObra, allowedObraIds);
        const { data, error } = await q;
        if (error) throw error;
        if (!data?.length) break;
        rows.push(...data as unknown as DespesaComObra[]);
        offset += data.length;
      }
      return rows;
    },
  });

  return { ...query, despesas: query.data ?? [] };
}
