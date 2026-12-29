import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { podeAcessarFinanceiro } from '../filtros';
import { financeiroKeys } from '../queryKeys';
import type { DreData, FluxoCaixaData, RentabilidadeObra } from '../relatoriosGerenciais';
export function useFluxoCaixa(inicio: string, fim: string, centro: string, previstos: boolean) {
  const {user,role,empresaId}=useAuth();
  return useQuery({queryKey:financeiroKeys.relatorio(user?.id??'',role,empresaId,'fluxo',inicio,fim,centro,previstos),enabled:!!user && podeAcessarFinanceiro(role) && !!inicio && !!fim && inicio<=fim,placeholderData:keepPreviousData,queryFn:async()=>{
    const {data,error}=await supabase.rpc('financeiro_fluxo_caixa',{_inicio:inicio,_fim:fim,_centro:centro,_previstos:previstos}); if(error) throw error; if(!data) throw new Error('Fluxo indisponível.'); return data as unknown as FluxoCaixaData;
  }});
}
export function useDre(ano: number, centro: string, regime: 'competencia'|'caixa') {
  const {user,role,empresaId}=useAuth();
  return useQuery({queryKey:financeiroKeys.relatorio(user?.id??'',role,empresaId,'dre',ano,centro,regime),enabled:!!user && podeAcessarFinanceiro(role) && Number.isInteger(ano) && ano>0 && ano<=9999,placeholderData:keepPreviousData,queryFn:async()=>{
    const {data,error}=await supabase.rpc('financeiro_dre',{_ano:ano,_centro:centro,_regime:regime}); if(error) throw error; if(!data) throw new Error('DRE indisponível.'); return data as unknown as DreData;
  }});
}
export function useRentabilidade(centro: string) {
  const {user,role,empresaId}=useAuth();
  return useQuery({queryKey:financeiroKeys.relatorio(user?.id??'',role,empresaId,'rentabilidade',centro),enabled:!!user && podeAcessarFinanceiro(role),placeholderData:keepPreviousData,queryFn:async()=>{
    const {data,error}=await supabase.rpc('financeiro_rentabilidade_obras',{_centro:centro}); if(error) throw error; if(!data) throw new Error('Rentabilidade indisponível.'); return data as unknown as RentabilidadeObra[];
  }});
}
