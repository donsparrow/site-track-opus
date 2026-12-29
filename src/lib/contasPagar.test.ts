import { expect, it } from 'vitest';
import { contasPagar } from './contasPagar';
it('soma somente pendentes, inclusive vencidas e sem vencimento, e conta vencidas estritamente antes de hoje', () => {
  expect(contasPagar([
    { valor: 100, status: 'pago', data_vencimento: '2026-12-01' },
    { valor: 10, status: 'pendente', data_vencimento: '2026-12-28' },
    { valor: 20, status: 'pendente', data_vencimento: '2026-12-29' },
    { valor: 30, status: 'pendente', data_vencimento: '2027-01-01' },
    { valor: 40, status: 'pendente', data_vencimento: null },
  ], '2026-12-29')).toEqual({ total: 100, quantidade: 4, vencidas: 1 });
});