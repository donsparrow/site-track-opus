import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { aplicarCentro } from '../filtros';
import { financeiroKeys } from '../queryKeys';
import { useFinanceiroScope } from './useObrasFinanceiro';
import type { ObraOption } from '../types';
import type { ParcelaLista } from '../contas';
export function useParcelasLista({ filterObra, obras, obrasReady }: { filterObra: string; obras: ObraOption[]; obrasReady: boolean }) {
  const { user, role, empresaId, obrasFilterLoading } = useFinanceiroScope();
  const ids = obras.map(o => o.id);
  return useQuery({ queryKey: financeiroKeys.parcelasLista(user?.id ?? '', role, empresaId, filterObra, ids), enabled: !!user && obrasReady && !obrasFilterLoading, placeholderData: keepPreviousData,
    queryFn: async (): Promise<ParcelaLista[]> => {
      const rows: ParcelaLista[] = []; let offset = 0;
      for (;;) {
        let q = supabase.from('parcelas').select('id, receita_id, empresa_id, numero_parcela, valor, data_vencimento, data_recebimento, forma_pagamento, status, created_at, updated_at, receitas!inner(descricao, obra_id, cliente_nome, numero_parcelas, obras(nome), financeiro_categorias(nome))').order('data_vencimento').order('id').range(offset, offset + 499);
        q = aplicarCentro(q, filterObra, ids, 'receitas.obra_id', 'receitas');
        const { data, error } = await q; if (error) throw error; if (!data?.length) break;
        rows.push(...data as unknown as ParcelaLista[]); offset += data.length;
      }
      return rows;
    } });
}
