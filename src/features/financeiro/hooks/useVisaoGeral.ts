import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { financeiroKeys } from '../queryKeys';
import { podeAcessarFinanceiro } from '../filtros';

export interface VisaoGeralData {
  kpis: { recebido: number; pago: number; saldo_periodo: number; a_receber_30: number; a_receber_vencido: number; a_receber_vencido_qtd: number; a_pagar_30: number; a_pagar_vencido: number; a_pagar_vencido_qtd: number; a_pagar_sem_vencimento: number; a_pagar_sem_vencimento_qtd: number; receita_competencia: number; impostos_competencia: number; custos_diretos_competencia: number; margem_contribuicao_pct: number | null };
  mensal: { mes: string; entradas: number; saidas: number; saldo_acumulado: number }[];
  projecao: { saldo_atual: number; pontos: { data: string; saldo: number }[] };
  despesas_categoria: { categoria_id: string; nome: string; grupo: string; total: number }[];
  receitas_categoria: { categoria_id: string; nome: string; total: number }[];
  margem_obras: { obra_id: string; nome: string; faturado: number; custos_diretos: number; margem_pct: number | null }[];
}
export function useVisaoGeral(inicio: string, fim: string, centro: string) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: financeiroKeys.visaoGeral(user?.id ?? '', role, inicio, fim, centro),
    enabled: !!user && podeAcessarFinanceiro(role) && !!inicio && !!fim && inicio <= fim,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('financeiro_visao_geral', { _inicio: inicio, _fim: fim, _centro: centro });
      if (error) throw error;
      if (!data) throw new Error('Não foi possível carregar a visão financeira.');
      return data as unknown as VisaoGeralData;
    },
  });
}