import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { financeiroKeys } from '../queryKeys';
import type { ObraOption } from '../types';
import { useFinanceiroScope } from './useObrasFinanceiro';

/** Apenas parcelas em aberto das obras do escopo atual; não inclui receitas avulsas. */
export function useParcelasEmAberto({ filterObra, obras, obrasReady }: {
  filterObra: string; obras: ObraOption[]; obrasReady: boolean;
}) {
  const { user, role } = useAuth();
  const { obrasFilterLoading } = useFinanceiroScope();
  const ids = obras.map(o => o.id);
  const query = useQuery({
    queryKey: [...financeiroKeys.parcelasEmAberto(user?.id ?? '', role, filterObra), ids],
    enabled: !!user && !obrasFilterLoading && obrasReady,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      if (ids.length === 0 || (filterObra !== 'all' && !ids.includes(filterObra))) return [];
      const rows: { valor: number }[] = [];
      let offset = 0;
      for (;;) {
        let q = supabase.from('parcelas').select('id, valor, receitas!inner(obra_id)')
          .is('data_recebimento', null).order('id').range(offset, offset + 499);
        q = filterObra === 'all' ? q.in('receitas.obra_id', ids) : q.eq('receitas.obra_id', filterObra);
        const { data, error } = await q;
        if (error) throw error;
        if (!data?.length) break;
        rows.push(...data.map(p => ({ valor: Number(p.valor) })));
        offset += data.length;
      }
      return rows;
    },
  });
  return { ...query, parcelasEmAberto: query.data ?? [] };
}
