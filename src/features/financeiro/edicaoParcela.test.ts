import { expect, it } from 'vitest';
import { edicaoParcelaUnica, formaPagamentoContrato } from './edicaoParcela';
import type { ReceitaComObra } from './types';

it('uma parcela usa edição de recebível nas duas visões, mesmo com metadado antigo', () => {
  expect(edicaoParcelaUnica({ numero_parcelas: 3, parcelas: [{ valor: 11300 }] } as ReceitaComObra)).toBe(true);
});
it('três parcelas mantêm edição normal, mesmo com metadado antigo', () => {
  expect(edicaoParcelaUnica({ numero_parcelas: 1, parcelas: [{ valor: 100 }, { valor: 100 }, { valor: 100 }] } as ReceitaComObra)).toBe(false);
});
it('não assume parcela única quando a contagem não está disponível', () => {
  expect(edicaoParcelaUnica({ numero_parcelas: 1 } as ReceitaComObra)).toBe(false);
});
it.each([['avista', 'À vista'], ['Avista', 'À vista'], ['parcelado', 'Parcelado'], ['Parcelado', 'Parcelado'], ['pix', 'pix']])('exibe %s como %s', (forma, esperado) => {
  expect(formaPagamentoContrato(forma)).toBe(esperado);
});