import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { isStorageError } from '@supabase/storage-js';
import { supabase } from '@/integrations/supabase/client';
import type { TablesInsert } from '@/integrations/supabase/types';
import { financeiroPrefixes } from '../queryKeys';
import type { DespesaComObra, Parcela, TipoRegistroAnexo } from '../types';

interface EditarReceitaInput {
  id: string;
  descricao: string;
  valor_total: number;
  observacoes: string | null;
  categoria_id?: string;
  cliente_nome?: string;
  cliente_documento?: string;
}

interface EditarParcelaInput {
  id: string;
  receita_id: string;
  valor: number;
  data_vencimento: string;
  forma_pagamento: string | null;
}

interface ReceberParcelaInput {
  parcelaId: string;
  dataRecebimento: string;
  receitaId: string;
  formaPagamento: string;
}

interface EditarDespesaInput {
  original: DespesaComObra;
  categoria_id?: string;
  obra_id?: string | null;
  valor: number;
  descricao: string;
  data: string;
  tipo: string;
  forma_pagamento: string | null;
  tipo_pagamento: string;
  data_vencimento: string | null;
}

interface UploadAnexosInput {
  registroId: string;
  tipoRegistro: TipoRegistroAnexo;
  tipoAnexo: string;
  files: File[];
}

export function useFinanceiroMutations() {
  const qc = useQueryClient();

  const invalidate = (prefixes: readonly (readonly string[])[]) => {
    prefixes.forEach((p) => qc.invalidateQueries({ queryKey: p }));
  };

  const invalidateListas = () =>
    invalidate([
      ['dashboard'],
      ['parcelas-em-aberto-financeiro'],
      financeiroPrefixes.visaoGeral, financeiroPrefixes.relatorios,
      financeiroPrefixes.receitas,
      financeiroPrefixes.despesas,
      financeiroPrefixes.parcelas,
      financeiroPrefixes.parcelasRecebidas,
    ]);

  const erroComMensagem = (error: unknown, msgRede = 'Sem conexão com o servidor. Verifique sua conexão e tente novamente.') => {
    const msg = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? '');
    if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) {
      toast.error(msgRede);
      return;
    }
    toast.error('Erro: ' + (msg || 'desconhecido'));
  };
  const onError = (error: unknown) => erroComMensagem(error);

  /** Envia um arquivo ao bucket e registra em financeiro_anexos. Lança erro em falha. */
  const uploadParaFinanceiroAnexos = async ({
    registroId,
    tipoRegistro,
    tipoAnexo,
    file,
  }: {
    registroId: string;
    tipoRegistro: TipoRegistroAnexo;
    tipoAnexo: string;
    file: File;
  }) => {
    const ext = file.name.split('.').pop();
    const path = `financeiro/${tipoRegistro}/${Date.now()}_${Math.random()
      .toString(36)
      .slice(2)}.${ext}`;
    const { error: upErr } = await supabase.storage.from('anexos').upload(path, file);
    if (upErr) throw upErr;
    const { error } = await supabase.from('financeiro_anexos').insert({
      tipo_registro: tipoRegistro,
      registro_id: registroId,
      tipo_anexo: tipoAnexo,
      nome_arquivo: file.name,
      url_arquivo: path,
    });
    if (error) throw error;
  };

  /** Cria o registro e, se houver arquivo, tenta anexar. Retorna true se o anexo falhou. */
  const criarComAnexo = async (
    tabela: 'receitas' | 'despesas',
    payload: TablesInsert<'receitas'> | TablesInsert<'despesas'>,
    anexoFile: File | null | undefined,
    tipoAnexo: string | undefined,
  ) => {
    const { data, error } = await supabase
      .from(tabela)
      .insert(payload as never)
      .select('id')
      .single();
    if (error) throw error;
    return anexarAoRegistro(
      (data as { id: string }).id,
      tabela === 'receitas' ? 'receita' : 'despesa',
      anexoFile,
      tipoAnexo,
    );
  };

  /** Anexa o arquivo (se houver) ao registro recém-criado. Retorna true se o anexo falhou. */
  async function anexarAoRegistro(
    registroId: string,
    tipoRegistro: TipoRegistroAnexo,
    anexoFile: File | null | undefined,
    tipoAnexo: string | undefined,
  ) {
    if (!anexoFile) return false;
    try {
      await uploadParaFinanceiroAnexos({
        registroId,
        tipoRegistro,
        tipoAnexo: tipoAnexo || 'nota_fiscal',
        file: anexoFile,
      });
      return false;
    } catch (e) {
      console.warn('Falha ao enviar anexo', e);
      return true;
    }
  }

  /* ---------------- RECEITAS ---------------- */

  const criarReceita = useMutation({
    mutationFn: async ({
      payload,
      parcelas,
      anexoFile,
      tipoAnexo,
      chaveEnvio,
    }: {
      payload: {
        obra_id: string;
        descricao: string;
        valor_total: number;
        forma_pagamento: string;
        observacoes: string | null;
      };
      parcelas: { valor: number; data_vencimento: string }[];
      anexoFile?: File | null;
      tipoAnexo?: string;
      chaveEnvio?: string;
    }) => {
      const { data: id, error } = await supabase.rpc('criar_receita_com_parcelas', {
        _chave_envio: chaveEnvio,
        _obra_id: payload.obra_id,
        _descricao: payload.descricao,
        _valor_total: payload.valor_total,
        _forma_pagamento: payload.forma_pagamento,
        _observacoes: payload.observacoes as string,
        _parcelas: parcelas,
      });
      if (error) throw error;
      return anexarAoRegistro(id as string, 'receita', anexoFile, tipoAnexo);
    },
    onSuccess: (anexoFalhou) => {
      toast.success('Receita criada!');
      if (anexoFalhou)
        toast.warning('Receita salva, mas o anexo não foi enviado. Abra o registro e anexe novamente.');
      invalidateListas();
      invalidate([financeiroPrefixes.anexos]);
    },
    onError: (e) => erroComMensagem(e, 'Sem conexão com o servidor. Verifique se a receita já aparece na lista antes de tentar de novo.'),
  });


  const editarReceita = useMutation({
    mutationFn: async ({ id, ...values }: EditarReceitaInput) => {
      const { error } = await supabase.from('receitas').update(values).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Receita atualizada com sucesso!');
      invalidateListas();
    },
    onError,
  });

  const excluirReceita = useMutation({
    mutationFn: async (receitaId: string) => {
      const { error: pErr } = await supabase.from('parcelas').delete().eq('receita_id', receitaId);
      if (pErr) throw pErr;
      const { error } = await supabase.from('receitas').delete().eq('id', receitaId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Receita e parcelas excluídas com sucesso!');
      invalidateListas();
    },
    onError,
  });

  /* ---------------- PARCELAS ---------------- */

  const ajustarTotalReceita = useMutation({
    mutationFn: async (receitaId: string) => {
      const { data, error } = await supabase.rpc('ajustar_total_receita_ao_parcelado', { _receita_id: receitaId });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { toast.success('Total da receita ajustado!'); invalidateListas(); },
    onError,
  });

  const editarRecebivel = useMutation({
    mutationFn: async (values: { parcelaId: string; valor: number; data_vencimento: string; forma_pagamento: string | null; descricao: string; categoria_id: string }) => {
      const { error } = await supabase.rpc("editar_receita_parcela_unica", { _parcela_id: values.parcelaId, _valor: values.valor, _data_vencimento: values.data_vencimento, _forma_pagamento: values.forma_pagamento, _descricao: values.descricao, _categoria_id: values.categoria_id });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Parcela atualizada"); invalidateListas(); },
    onError,
  });

  const editarParcela = useMutation({
    mutationFn: async ({ id, valor, data_vencimento, forma_pagamento }: EditarParcelaInput) => {
      const { error } = await supabase
        .from('parcelas')
        .update({ valor, data_vencimento, forma_pagamento })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Parcela atualizada com sucesso!');
      invalidateListas();
    },
    onError,
  });

  const excluirParcela = useMutation({
    mutationFn: async ({ id }: { id: string; receitaId: string | null }) => {
      const { error } = await supabase.from('parcelas').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Parcela excluída com sucesso!');
      invalidateListas();
    },
    onError,
  });

  /** Atualização otimista: a parcela aparece como recebida antes da resposta. */
  const receberParcela = useMutation({
    mutationFn: async ({ parcelaId, formaPagamento, dataRecebimento }: ReceberParcelaInput) => {
      const { error } = await supabase
        .from('parcelas')
        .update({
          data_recebimento: dataRecebimento,
          status: 'recebido',
          forma_pagamento: formaPagamento,
        })
        .eq('id', parcelaId);
      if (error) throw error;
    },
    onMutate: async ({ parcelaId, receitaId, formaPagamento, dataRecebimento }: ReceberParcelaInput) => {
      const key = ['parcelas', receitaId];
      await qc.cancelQueries({ queryKey: key });
      const snapshot = qc.getQueryData<Parcela[]>(key);
      qc.setQueryData<Parcela[]>(key, (old) =>
        (old ?? []).map((p) =>
          p.id === parcelaId
            ? {
                ...p,
                status: 'recebido',
                forma_pagamento: formaPagamento,
                data_recebimento: dataRecebimento,
              }
            : p,
        ),
      );
      return { key, snapshot };
    },
    onError: (error, _vars, context) => {
      if (context?.snapshot) qc.setQueryData(context.key, context.snapshot);
      onError(error);
    },
    onSuccess: () => {
      toast.success('Parcela marcada como recebida!');
    },
    onSettled: () => invalidateListas(),
  });

  /** Cria uma parcela com o saldo não parcelado e atualiza o nº de parcelas da receita. */
  const criarParcelaSaldo = useMutation({
    mutationFn: async (input: {
      receitaId: string;
      valor: number;
      data_vencimento: string;
      numero_parcela: number;
      quantidade: number;
    }) => {
      const { error } = await supabase.from('parcelas').insert({
        receita_id: input.receitaId,
        numero_parcela: input.numero_parcela,
        valor: input.valor,
        data_vencimento: input.data_vencimento,
      });
      if (error) throw error;
      const { error: rErr } = await supabase
        .from('receitas')
        .update({ numero_parcelas: input.quantidade })
        .eq('id', input.receitaId);
      if (rErr) throw rErr;
    },
    onSuccess: () => {
      toast.success('Parcela criada!');
      invalidateListas();
    },
    onError,
  });

  /* ---------------- DESPESAS ---------------- */

  const criarDespesa = useMutation({
    mutationFn: async ({
      payload,
      anexoFile,
      tipoAnexo,
    }: {
      payload: TablesInsert<'despesas'>;
      anexoFile?: File | null;
      tipoAnexo?: string;
    }) => criarComAnexo('despesas', payload, anexoFile, tipoAnexo),
    onSuccess: (anexoFalhou) => {
      toast.success('Despesa registrada!');
      if (anexoFalhou)
        toast.warning('Despesa salva, mas o anexo não foi enviado. Abra o registro e anexe novamente.');
      invalidateListas();
      invalidate([financeiroPrefixes.anexos]);
    },
    onError,
  });


  const editarDespesa = useMutation({
    mutationFn: async (input: EditarDespesaInput) => {
      const { original, ...values } = input;
      const { error } = await supabase.from('despesas').update(values).eq('id', original.id);
      if (error) throw error;

      // Sincroniza de volta com manutenção de ferramentas quando vinculada.
      if (!original.manutencao_id) return;

      const oldValor = Number(original.valor);
      const newValor = values.valor;
      const oldData = original.data;
      const newData = values.data;
      const oldDescricao = original.descricao;
      const newDescricao = values.descricao;

      const hasChanges =
        oldValor !== newValor || oldData !== newData || oldDescricao !== newDescricao;
      if (!hasChanges) return;

      await supabase
        .from('manutencao_ferramentas')
        .update({
          valor: newValor,
          data: newData,
          descricao: newDescricao,
          forma_pagamento: values.forma_pagamento,
        })
        .eq('id', original.manutencao_id);

      const { data: manutData } = await supabase
        .from('manutencao_ferramentas')
        .select('id, obra_id, empresa_id')
        .eq('id', original.manutencao_id)
        .single();

      if (!manutData) return;

      const { data: histEntry } = await supabase
        .from('ferramentas_historico')
        .select('ferramenta_id')
        .eq('tipo_evento', 'manutencao')
        .eq('obra_id', manutData.obra_id as string)
        .eq('empresa_id', manutData.empresa_id as string)
        .order('created_at', { ascending: false })
        .limit(1);

      const ferramentaId = histEntry?.[0]?.ferramenta_id;

      const changes: string[] = [];
      if (oldValor !== newValor)
        changes.push(`Valor: R$ ${oldValor.toFixed(2)} → R$ ${newValor.toFixed(2)}`);
      if (oldData !== newData)
        changes.push(
          `Data: ${new Date(oldData + 'T00:00:00').toLocaleDateString('pt-BR')} → ${new Date(
            newData + 'T00:00:00',
          ).toLocaleDateString('pt-BR')}`,
        );
      if (oldDescricao !== newDescricao) changes.push('Descrição alterada');

      if (ferramentaId && changes.length > 0) {
        await supabase.from('ferramentas_historico').insert({
          ferramenta_id: ferramentaId,
          tipo_evento: 'manutencao',
          descricao: `Manutenção atualizada via financeiro: ${changes.join('; ')}`,
          obra_id: manutData.obra_id,
          empresa_id: manutData.empresa_id,
        });
      }
    },
    onSuccess: () => {
      toast.success('Despesa atualizada com sucesso!');
      invalidateListas();
    },
    onError,
  });

  const excluirDespesa = useMutation({
    mutationFn: async (despesaId: string) => {
      const { error } = await supabase.from('despesas').delete().eq('id', despesaId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Despesa excluída com sucesso!');
      invalidateListas();
    },
    onError,
  });

  /* ---------------- ANEXOS ---------------- */

  const uploadAnexos = useMutation({
    mutationFn: async ({ registroId, tipoRegistro, tipoAnexo, files }: UploadAnexosInput) => {
      for (const file of files) {
        try {
          await uploadParaFinanceiroAnexos({ registroId, tipoRegistro, tipoAnexo, file });
        } catch (e) {
          // Mantém o comportamento anterior: falha de upload avisa e segue; falha no registro interrompe.
          if (isStorageError(e)) {
            toast.error('Erro ao enviar ' + file.name + ': ' + (e as Error).message);
            continue;
          }
          throw e;
        }
      }
    },
    onSuccess: () => {
      toast.success('Arquivo(s) anexado(s) com sucesso!');
      invalidate([financeiroPrefixes.anexos]);
    },
    onError,
  });

  return {
    anexarAoRegistro,
    criarReceita,
    editarReceita,
    excluirReceita,
    editarParcela,
    editarRecebivel,
    ajustarTotalReceita,
    excluirParcela,
    receberParcela,
    criarParcelaSaldo,
    criarDespesa,
    editarDespesa,
    excluirDespesa,
    uploadAnexos,
  };
}
