import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { calcularExecutadoPago, type AditivoFF, type ExecutadoPago } from '../calc';
import { fisicoFinanceiroKeys } from '../queryKeys';

export interface FisicoFinanceiro {
  calc: ExecutadoPago;
  aditivos: AditivoFF[];
  valorContrato: number | null;
  valoresAditivos: Record<string, number>;
  parcelasPagas: number;
  parcelasTotal: number;
  totalLancado: number | null;
  observacaoTecnica: string | null;
  exibirCliente: boolean;
}

/** Comparativo da obra via função protegida; null quando quem chama não pode ver. */
export function useFisicoFinanceiro(obraId: string, enabled = true) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: fisicoFinanceiroKeys.obra(obraId, user?.id ?? '', role ?? null),
    enabled: !!obraId && !!user?.id && enabled,
    queryFn: async (): Promise<FisicoFinanceiro | null> => {
      const [rpc, ativs, adits, obra] = await Promise.all([
        supabase.rpc('fisico_financeiro_obra', { _obra_id: obraId }),
        supabase
          .from('cronograma_atividades')
          .select('id, peso, percentual_concluido, tipo_atividade, aditivo_id, cronograma!inner(obra_id)')
          .eq('cronograma.obra_id', obraId),
        supabase.from('obra_aditivos').select('id, descricao, dias_adicionais').eq('obra_id', obraId).order('created_at', { ascending: true }),
        supabase.from('obras').select('prazo_contratual_dias').eq('id', obraId).maybeSingle(),
      ]);
      if (rpc.error) throw rpc.error;
      const linha = (rpc.data ?? [])[0];
      if (!linha) return null;
      if (ativs.error) throw ativs.error;
      if (adits.error) throw adits.error;
      if (obra.error) throw obra.error;

      const aditivos = (adits.data ?? []) as AditivoFF[];
      const lista = Array.isArray(linha.aditivos) ? (linha.aditivos as { aditivo_id: string; valor: number }[]) : [];
      const valoresAditivos: Record<string, number> = {};
      lista.forEach((v) => { valoresAditivos[v.aditivo_id] = Number(v.valor) || 0; });
      const valorContrato = linha.valor_contrato == null ? null : Number(linha.valor_contrato);

      return {
        calc: calcularExecutadoPago({
          atividades: ativs.data ?? [],
          aditivos,
          valores: { contrato: valorContrato, aditivos: lista },
          totalPago: Number(linha.total_pago) || 0,
          prazoContratual: obra.data?.prazo_contratual_dias ?? 0,
        }),
        aditivos,
        valorContrato,
        valoresAditivos,
        parcelasPagas: linha.parcelas_pagas ?? 0,
        parcelasTotal: linha.parcelas_total ?? 0,
        totalLancado: linha.total_lancado == null ? null : Number(linha.total_lancado),
        observacaoTecnica: linha.observacao_tecnica ?? null,
        exibirCliente: !!linha.exibir_cliente,
      };
    },
  });
}

export interface SalvarFisicoFinanceiro {
  valorContrato: number | null;
  exibirCliente: boolean;
  observacaoTecnica: string | null;
  aditivos: { aditivo_id: string; valor: number | null }[];
}

/** Grava a configuração (só diretor/admin geral). Todo registro leva a empresa DA OBRA, nunca a de quem salva. */
export function useSalvarFisicoFinanceiro(obraId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dados: SalvarFisicoFinanceiro) => {
      const { data: obra, error: obraErr } = await supabase.from('obras').select('empresa_id').eq('id', obraId).maybeSingle();
      if (obraErr) throw obraErr;
      const empresaId = obra?.empresa_id;
      if (!empresaId) throw new Error('Não foi possível identificar a empresa da obra.');

      const { error } = await supabase.from('obra_fisico_financeiro').upsert({
        obra_id: obraId,
        empresa_id: empresaId,
        valor_contrato: dados.valorContrato,
        exibir_cliente: dados.exibirCliente,
        observacao_tecnica: dados.observacaoTecnica,
      }, { onConflict: 'obra_id' });
      if (error) throw error;

      const comValor = dados.aditivos.filter((a) => a.valor != null);
      const semValor = dados.aditivos.filter((a) => a.valor == null).map((a) => a.aditivo_id);
      if (comValor.length) {
        const { error: upErr } = await supabase.from('obra_aditivo_valores').upsert(
          comValor.map((a) => ({ aditivo_id: a.aditivo_id, obra_id: obraId, empresa_id: empresaId, valor: a.valor as number })),
          { onConflict: 'aditivo_id' },
        );
        if (upErr) throw upErr;
      }
      if (semValor.length) {
        const { error: delErr } = await supabase.from('obra_aditivo_valores').delete().in('aditivo_id', semValor);
        if (delErr) throw delErr;
      }
    },
    // As gravações não são uma transação única: recarrega também em caso de erro para mostrar o que ficou salvo.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['fisico-financeiro', obraId] }),
  });
}
