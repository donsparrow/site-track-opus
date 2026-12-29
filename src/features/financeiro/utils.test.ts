import { afterEach, describe, expect, it, vi } from 'vitest';
import { despesaPagaNoExtrato, pagamentoDespesa, resumoCaixa, rotuloParcela, statusDespesa, statusParcela } from './utils';
import type { Parcela } from './types';

afterEach(() => vi.useRealTimers());
describe('caixa real', () => {
  it('saldo é recebido menos pago, com valores em aberto separados', () => {
    expect(resumoCaixa([{ valor: 200 }], [{ valor: 50, status: 'pago' }, { valor: 70, status: 'pendente' }], [{ valor: 100 }]))
      .toEqual({ recebido: 200, pago: 50, saldo: 150, aReceber: 100, aPagar: 70 });
  });
  it('preserva saldo negativo', () => {
    expect(resumoCaixa([{ valor: 20 }], [{ valor: 50, status: 'pago' }], []).saldo).toBe(-30);
  });
});
describe('status da despesa', () => {
  it.each([
    ['pago', '2026-12-28', 'paga'],
    ['pendente', '2026-12-28', 'vencida'],
    ['pendente', '2026-12-29', 'vence_hoje'],
    ['pendente', '2026-12-30', 'pendente'],
    ['pendente', null, 'sem_vencimento'],
  ])('%s com vencimento %s resulta em %s', (status, data_vencimento, esperado) => {
    expect(statusDespesa({ status, data_vencimento }, '2026-12-29')).toBe(esperado);
  });
  it('depois das 21h permanece no dia de Brasília', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-30T01:30:00Z'));
    expect(statusDespesa({ status: 'pendente', data_vencimento: '2026-12-29' })).toBe('vence_hoje');
    expect(statusParcela({ data_recebimento: null, data_vencimento: '2026-12-29' } as Parcela)).toBe('pendente');
  });
});
describe('pagamentos e extrato', () => {
  it.each(['pix', 'boleto', 'transferencia', 'dinheiro'])('pagar com %s grava os três campos', forma => {
    expect(pagamentoDespesa('2026-12-29', forma)).toEqual({ status: 'pago', data_pagamento: '2026-12-29', forma_pagamento: forma });
  });
  it('pagamento exige data e uma das quatro formas', () => {
    expect(() => pagamentoDespesa('', 'pix')).toThrow();
    expect(() => pagamentoDespesa('2026-12-29', 'cartao')).toThrow();
  });
  it('extrato exclui pendentes e exige data de pagamento', () => {
    expect(despesaPagaNoExtrato({ status: 'pendente', data_pagamento: null })).toBe(false);
    expect(despesaPagaNoExtrato({ status: 'pago', data_pagamento: null })).toBe(false);
    expect(despesaPagaNoExtrato({ status: 'pago', data_pagamento: '2026-12-29' })).toBe(true);
  });
});

it.each([[1, 1, "Serviço"], [2, 3, "Serviço — parcela 2/3"]])("rótulo com parcela %s de %s", (numero, total, esperado) => { expect(rotuloParcela("Serviço", numero as number, total as number)).toBe(esperado); });
