import { hojeLocal } from '@/lib/dataLocal';
import { saldoNaoParcelado } from './parcelasCalc';
import type { DespesaComObra, Parcela, ReceitaComObra, StatusParcela } from './types';

export const fmt = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

export const rotuloParcela = (descricao: string, numero: number, total: number) =>
  total > 1 ? `${descricao} — parcela ${numero}/${total}` : descricao;

export const fmtData = (data?: string | null) =>
  data ? new Date(data + 'T00:00:00').toLocaleDateString('pt-BR') : '—';

export const tipoLabels: Record<string, string> = {
  material: 'Material',
  mao_obra: 'Mão de obra',
  ferramenta: 'Ferramenta',
  manutencao: 'Manutenção',
  outros: 'Outros',
};

export const somaReceitas = (receitas: ReceitaComObra[]) =>
  receitas.reduce((s, r) => s + Number(r.valor_total), 0);

export const somaDespesas = (despesas: DespesaComObra[]) =>
  despesas.reduce((s, d) => s + Number(d.valor), 0);

export const calcSaldo = (totalReceitas: number, totalDespesas: number) =>
  totalReceitas - totalDespesas;

/** Saldo não parcelado da receita (total − soma das parcelas). */
export const saldoReceita = (r: ReceitaComObra) =>
  saldoNaoParcelado(Number(r.valor_total), (r.parcelas ?? []).map((p) => Number(p.valor)));

export const statusParcela = (p: Parcela): StatusParcela => {
  const today = hojeLocal();
  if (p.data_recebimento) return 'recebido';
  return p.data_vencimento < today ? 'atrasado' : 'pendente';
};

/** Caixa real; valores contratados e despesas pendentes não compõem o saldo. */
export function resumoCaixa(
  recebidas: { valor: number }[],
  despesas: Pick<DespesaComObra, 'valor' | 'status'>[],
  abertas: { valor: number }[],
) {
  const recebido = recebidas.reduce((s, p) => s + Number(p.valor), 0);
  const pago = despesas.filter(d => d.status === 'pago').reduce((s, d) => s + Number(d.valor), 0);
  const aReceber = abertas.reduce((s, p) => s + Number(p.valor), 0);
  const aPagar = despesas.filter(d => d.status === 'pendente').reduce((s, d) => s + Number(d.valor), 0);
  return { recebido, pago, saldo: recebido - pago, aReceber, aPagar };
}

export function statusDespesa(d: Pick<DespesaComObra, 'status' | 'data_vencimento'>, hoje = hojeLocal()) {
  if (d.status === 'pago') return 'paga';
  if (!d.data_vencimento) return 'sem_vencimento';
  if (d.data_vencimento < hoje) return 'vencida';
  if (d.data_vencimento === hoje) return 'vence_hoje';
  return 'pendente';
}

export function despesaPagaNoExtrato(d: { status: string; data_pagamento: string | null }) {
  return d.status === 'pago' && !!d.data_pagamento;
}

export const formasPagamentoDespesa = ['pix', 'boleto', 'transferencia', 'dinheiro'] as const;
export function pagamentoDespesa(data: string, forma: string) {
  if (!data) throw new Error('Informe a data do pagamento.');
  if (!formasPagamentoDespesa.some(f => f === forma)) throw new Error('Escolha a forma de pagamento.');
  return { status: 'pago', data_pagamento: data, forma_pagamento: forma };
}
