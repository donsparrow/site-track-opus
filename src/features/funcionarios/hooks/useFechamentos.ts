import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { funcionariosPrefixes } from '../queryKeys';
import { financeiroPrefixes } from '@/features/financeiro/queryKeys';
import { useState } from 'react';

export const AVISO_FECHAMENTO_LEGADO = 'Este fechamento é anterior à atualização do Financeiro. As despesas de mão de obra dele NÃO serão removidas automaticamente. Exclua-as no Financeiro antes de fechar a quinzena de novo, para não duplicar.';

export interface DetalheObra {
  obra_id: string | null;
  obra_texto: string | null;
  obra_nome: string;
  dias: number;
  valor: number;
}

export interface Fechamento {
  id: string;
  funcionario_id: string;
  empresa_id: string;
  periodo_inicio: string;
  periodo_fim: string;
  valor_diaria_congelado: number;
  dias_integrais: number;
  dias_meio: number;
  total_vales: number;
  valor_liquido: number;
  valor_nao_alocado: number;
  detalhamento_obras: DetalheObra[] | null;
  status: string;
  created_at: string;
}

export const fechamentosKeys = {
  lista: (funcionarioId: string | null) => ['funcionario-fechamentos', funcionarioId ?? 'todos'] as const,
  prefix: ['funcionario-fechamentos'] as const,
};

export function useFechamentos(funcionarioId: string | null) {
  const query = useQuery({
    queryKey: fechamentosKeys.lista(funcionarioId),
    queryFn: async (): Promise<Fechamento[]> => {
      let q = supabase
        .from('funcionario_fechamentos')
        .select('*')
        .order('periodo_inicio', { ascending: false });
      if (funcionarioId) q = q.eq('funcionario_id', funcionarioId);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as Fechamento[];
    },
  });
  return { ...query, fechamentos: query.data ?? [] };
}

export interface CriarFechamentoInput {
  funcionario_id: string;
  periodo_inicio: string;
  periodo_fim: string;
  valor_diaria_congelado: number;
  dias_integrais: number;
  dias_meio: number;
  total_vales: number;
  valor_liquido: number;
  valor_nao_alocado: number;
  detalhamento_obras: DetalheObra[];
  parcelas?: { adiantamento_id: string; valor: number }[];
}

export function useFechamentosMutations() {
  const qc = useQueryClient();
  const { empresaId, isAdmin } = useAuth();
  const [confirmacaoLegada, setConfirmacaoLegada] = useState<string | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: fechamentosKeys.prefix });

  const fechar = useMutation({
    mutationFn: async (input: CriarFechamentoInput) => {
      if (!empresaId) throw new Error('Empresa não identificada');
      const { parcelas, ...fechamento } = input;
      if (parcelas && parcelas.length > 0) {
        const linhas = parcelas.map((p) => ({
          empresa_id: empresaId,
          funcionario_id: input.funcionario_id,
          data: input.periodo_fim,
          tipo: 'desconto',
          valor: p.valor,
          descricao: 'Parcela de adiantamento (fechamento)',
          lancamento_origem_id: p.adiantamento_id,
        }));
        const { error: errPar } = await supabase.from('funcionario_lancamentos').insert(linhas);
        if (errPar) throw errPar;
      }
      const { error } = await supabase.from('funcionario_fechamentos').insert({
        ...fechamento,
        empresa_id: empresaId,
        status: 'fechado',
        detalhamento_obras: fechamento.detalhamento_obras as unknown as never,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Quinzena fechada e despesas lançadas no Financeiro');
      invalidate();
      qc.invalidateQueries({ queryKey: financeiroPrefixes.despesas });
      qc.invalidateQueries({ queryKey: financeiroPrefixes.visaoGeral });
      qc.invalidateQueries({ queryKey: funcionariosPrefixes.lancamentos });
      qc.invalidateQueries({ queryKey: funcionariosPrefixes.adiantamentos });
    },
    onError: (e) => toast.error(`Erro ao fechar quinzena: ${e instanceof Error ? e.message : 'desconhecido'}`),
  });

  const reabrir = useMutation({
    mutationFn: async (input: string | { id: string; confirmado: true }) => {
      const id = typeof input === 'string' ? input : input.id;
      if (!isAdmin) throw new Error('Somente o diretor ou administrador pode reabrir fechamentos.');
      const [vinculos, fechamento] = await Promise.all([
        supabase.from('despesas').select('id', { count: 'exact', head: true }).eq('fechamento_id', id),
        supabase.from('funcionario_fechamentos').select('valor_liquido').eq('id', id).single(),
      ]);
      if (vinculos.error) throw vinculos.error;
      if (fechamento.error) throw fechamento.error;
      if (vinculos.count === null) throw new Error('Não foi possível conferir as despesas do fechamento.');
      if (vinculos.count === 0 && Number(fechamento.data.valor_liquido) > 0 && typeof input === 'string') {
        setConfirmacaoLegada(id);
        return { cancelado: true, vinculadas: 0 };
      }
      const { error } = await supabase
        .from('funcionario_fechamentos')
        .update({ status: 'reaberto' })
        .eq('id', id);
      if (error) throw error;
      return { cancelado: false, vinculadas: vinculos.count };
    },
    onSuccess: ({ cancelado, vinculadas }) => {
      if (cancelado) return;
      setConfirmacaoLegada(null);
      toast.success(vinculadas > 0 ? 'Fechamento reaberto — as despesas vinculadas foram removidas e serão recriadas ao fechar de novo.' : 'Fechamento reaberto — o ponto do período pode ser editado');
      invalidate();
      qc.invalidateQueries({ queryKey: financeiroPrefixes.despesas });
      qc.invalidateQueries({ queryKey: financeiroPrefixes.visaoGeral });
    },
    onError: (e) => toast.error(`Erro ao reabrir: ${e instanceof Error ? e.message : 'desconhecido'}`),
  });

  return { fechar, reabrir, confirmacaoLegada, cancelarReabertura: () => setConfirmacaoLegada(null) };
}
