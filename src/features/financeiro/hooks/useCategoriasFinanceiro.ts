import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { financeiroKeys } from '../queryKeys';
import type { CategoriaFinanceira } from '../lancamento';
export function useCategoriasFinanceiro(enabled = true) {
  const { user, role, empresaId } = useAuth();
  return useQuery({ queryKey: financeiroKeys.categorias(user?.id ?? '', role, empresaId), enabled: enabled && !!user && !!empresaId && (role === 'admin' || role === 'super_admin'),
    queryFn: async (): Promise<CategoriaFinanceira[]> => {
      const { data, error } = await supabase.from('financeiro_categorias').select('id, codigo, nome, tipo, grupo, ordem, ativo').eq('empresa_id', empresaId).eq('ativo', true).order('ordem').order('id');
      if (error) throw error; return data ?? [];
    },
  });
}
