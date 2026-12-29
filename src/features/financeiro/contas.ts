import { rotuloParcela } from './utils';
import { hojeLocal } from '@/lib/dataLocal';
import type { DespesaComObra, Parcela } from './types';
export type ChipConta = 'aberto' | 'vencidas' | 'a_vencer' | 'periodo' | 'revisar' | 'todas';
export type ParcelaLista = Parcela & { receitas: { descricao: string; obra_id: string | null; cliente_nome: string | null; numero_parcelas: number; obras: { nome: string } | null; financeiro_categorias: { nome: string } | null } };
export type Conta = { id: string; valor: number; vencimento: string | null; baixa: string | null; aberta: boolean; revisar: boolean; busca: string };
export const normalizarBusca = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
export function contaParcela(p: ParcelaLista): Conta { return { id: p.id, valor: Number(p.valor), vencimento: p.data_vencimento, baixa: p.data_recebimento, aberta: !p.data_recebimento, revisar: false, busca: [rotuloParcela(p.receitas.descricao, p.numero_parcela, p.receitas.numero_parcelas), p.receitas.cliente_nome, p.receitas.obras?.nome, p.receitas.obra_id === null ? 'J&A Administrativo' : '', p.receitas.financeiro_categorias?.nome].join(' ') }; }
export function contaDespesa(d: DespesaComObra): Conta { return { id: d.id, valor: Number(d.valor), vencimento: d.data_vencimento, baixa: d.data_pagamento, aberta: d.status === 'pendente', revisar: d.revisao_pendente, busca: [d.descricao, d.obras?.nome, d.obra_id === null ? 'J&A Administrativo' : '', d.financeiro_categorias?.nome].join(' ') }; }
export function atendeChip(c: Conta, chip: ChipConta, inicio: string, fim: string, hoje = hojeLocal()) {
  if (chip === 'aberto') return c.aberta;
  if (chip === 'vencidas') return c.aberta && !!c.vencimento && c.vencimento < hoje;
  if (chip === 'a_vencer') return c.aberta && !!c.vencimento && c.vencimento >= hoje;
  if (chip === 'periodo') return !c.aberta && !!c.baixa && !!inicio && !!fim && inicio <= fim && c.baixa >= inicio && c.baixa <= fim;
  if (chip === 'revisar') return c.aberta && c.revisar;
  return true;
}
export function filtrarContas(contas: Conta[], chip: ChipConta, busca: string, inicio: string, fim: string, hoje = hojeLocal()) { const termo = normalizarBusca(busca.trim()); return contas.filter(c => atendeChip(c, chip, inicio, fim, hoje) && normalizarBusca(c.busca).includes(termo)); }
export function statusConta(c: Conta, hoje = hojeLocal()) { return !c.aberta ? 'Recebida' : !c.vencimento ? 'Pendente · sem vencimento' : c.vencimento < hoje ? 'Vencida' : c.vencimento === hoje ? 'Vence hoje' : 'A vencer'; }
export function selecionadasValidas(contas: Conta[], ids: string[]) { return contas.filter(c => c.aberta && ids.includes(c.id)); }
export function abaFinanceiro(aba: string | null) { return aba === 'receitas' ? 'receber' : aba === 'despesas' ? 'pagar' : aba === 'extrato' ? 'fluxo' : ['receber', 'pagar', 'fluxo', 'dre', 'rentabilidade', 'notas'].includes(aba ?? '') ? aba! : 'visao'; }
