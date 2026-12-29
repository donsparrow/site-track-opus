import type { TablesInsert } from '@/integrations/supabase/types';
import { normalizarDocumento, validarDocumento } from '@/lib/documento';
import { somaValores, TOLERANCIA, type ParcelaRascunho } from './parcelasCalc';

export const gruposCategoria = { custo_direto: 'Custos diretos', despesa_fixa: 'Despesas fixas', imposto: 'Impostos', investimento: 'Investimentos' };
export const tipoLegadoCategoria = (codigo: string): string => ({ materiais: 'material', mao_obra_propria: 'mao_obra', ferramentas_consumiveis: 'ferramenta', manutencao_ferramentas: 'manutencao' }[codigo] ?? 'outros');
export type CondicaoLancamento = 'avista' | 'parcelado' | 'recorrente';
export interface CategoriaFinanceira { id: string; codigo: string; nome: string; tipo: string; grupo: string; ordem: number; ativo: boolean }
export function gerarRecorrencia(valor: number, dia: number, primeiro: string, ate: string): ParcelaRascunho[] {
  if (!Number.isFinite(valor) || valor <= 0 || !Number.isInteger(dia) || dia < 1 || dia > 31) throw new Error('Informe valor positivo e dia de vencimento entre 1 e 31.');
  const indice = (mes: string) => { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new Error('Informe o primeiro mês e o mês final.'); const [y, m] = mes.split('-').map(Number); return y * 12 + m - 1; };
  const inicio = indice(primeiro), fim = indice(ate), n = fim - inicio + 1;
  if (n < 1 || n > 36) throw new Error('A recorrência deve ter de 1 a 36 meses, com o mês final após o inicial.');
  return Array.from({ length: n }, (_, i) => {
    const y = Math.floor((inicio + i) / 12), m = (inicio + i) % 12 + 1;
    const d = Math.min(dia, new Date(y, m, 0).getDate());
    return { valor: Math.round(valor * 100) / 100, data_vencimento: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
  });
}
export interface LancamentoInput {
  tipo: 'receita' | 'despesa'; condicao: CondicaoLancamento; obraId: string | null; descricao: string; valor: number; data: string;
  categoria: CategoriaFinanceira; parcelas: ParcelaRascunho[]; chaveEnvio: string; grupoId: string;
  clienteNome?: string; clienteDocumento?: string; jaRecebido?: boolean; recebidaEm?: string; jaPago?: boolean; vencimento?: string; forma: string;
}
export function prepararLancamento(input: LancamentoInput, empresaId: string) {
  const { tipo, condicao, categoria, parcelas, obraId } = input;
  if (!empresaId || !input.descricao.trim() || !categoria?.id || !categoria.ativo || categoria.tipo !== tipo) throw new Error('Informe descrição e categoria ativa do tipo correto.');
  if (!Number.isFinite(input.valor) || input.valor <= 0 || !input.data) throw new Error('Informe valor maior que zero e data.');
  if (tipo === 'receita' && obraId === null && (!input.clienteNome?.trim() || !['cpf', 'cnpj'].includes(validarDocumento(input.clienteDocumento)))) throw new Error('Informe o nome do cliente e um CPF ou CNPJ válido.');
  if (condicao !== 'avista' && (!parcelas.length || parcelas.some(p => !Number.isFinite(p.valor) || p.valor <= 0 || !p.data_vencimento))) throw new Error('Confira os valores e vencimentos das parcelas.');
  if (condicao === 'parcelado' && (parcelas.length < 2 || (tipo === 'despesa' && parcelas.length > 24) || Math.abs(somaValores(parcelas.map(p => p.valor)) - input.valor) > TOLERANCIA)) throw new Error('A soma das parcelas deve ser igual ao valor total.');
  if (condicao === 'recorrente' && parcelas.length > 36) throw new Error('A recorrência deve ter no máximo 36 meses.');
  const linhas = condicao === 'avista' ? [{ valor: input.valor, data_vencimento: input.data }] : parcelas;
  const total = condicao === 'recorrente' ? somaValores(linhas.map(p => p.valor)) : input.valor;
  if (tipo === 'receita') {
    if (condicao === 'avista' && input.jaRecebido && (!input.recebidaEm || !input.forma)) throw new Error('Informe a data e a forma do recebimento.');
    return { tipo, total, quantidade: linhas.length, rpc: {
      _obra_id: obraId, _descricao: input.descricao.trim(), _valor_total: total, _forma_pagamento: condicao === 'avista' ? 'avista' : 'parcelado',
      _observacoes: null, _parcelas: linhas.map(p => ({ valor: Math.round(p.valor * 100) / 100, data_vencimento: p.data_vencimento })), _chave_envio: input.chaveEnvio,
      _categoria_id: categoria.id, _cliente_nome: obraId === null ? input.clienteNome.trim() : null, _cliente_documento: obraId === null ? normalizarDocumento(input.clienteDocumento) : null,
      _recebida_em: condicao === 'avista' && input.jaRecebido ? input.recebidaEm : null, _forma_recebimento: condicao === 'avista' && input.jaRecebido ? input.forma : null,
    } } as const;
  }
  if (condicao === 'avista' && !input.jaPago && !input.vencimento) throw new Error('Informe o vencimento da despesa pendente.');
  const despesas: TablesInsert<'despesas'>[] = linhas.map((p, i) => ({
    empresa_id: empresaId, obra_id: obraId, categoria_id: categoria.id, tipo: tipoLegadoCategoria(categoria.codigo), forma_pagamento: input.forma || null,
    descricao: condicao === 'parcelado' ? `${input.descricao.trim()} — parcela ${i + 1}/${linhas.length}` : input.descricao.trim(),
    valor: p.valor, data: condicao === 'recorrente' ? p.data_vencimento : input.data,
    tipo_pagamento: condicao === 'avista' && input.jaPago ? 'avista' : 'prazo',
    data_vencimento: condicao === 'avista' ? (input.jaPago ? null : input.vencimento) : p.data_vencimento,
    ...(condicao !== 'avista' ? { grupo_id: input.grupoId, grupo_tipo: condicao, grupo_numero: i + 1, grupo_total: linhas.length } : {}),
  }));
  return { tipo, total, quantidade: despesas.length, despesas } as const;
}
