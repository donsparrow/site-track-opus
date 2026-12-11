import { describe, expect, it } from 'vitest';
import { calcularExecutadoPago } from './calc';

const base = {
  atividades: [
    { peso: 57, percentual_concluido: 100, tipo_atividade: 'original', aditivo_id: null },
    { peso: 43, percentual_concluido: 0, tipo_atividade: 'original', aditivo_id: null },
    { peso: 10, percentual_concluido: 100, tipo_atividade: 'aditivo', aditivo_id: 'ad1' },
  ],
  aditivos: [{ id: 'ad1', descricao: 'Pintura extra', dias_adicionais: 10 }],
  prazoContratual: 60,
};

describe('calcularExecutadoPago', () => {
  it('contrato 92.000 a 57%, aditivo 9.250 a 100%, pago 54.500', () => {
    const r = calcularExecutadoPago({ ...base, valores: { contrato: 92000, aditivos: [{ aditivo_id: 'ad1', valor: 9250 }] }, totalPago: 54500 });
    expect(r.progressoContrato).toBe(57);
    expect(r.executadoContrato).toBe(52440);
    expect(r.executadoAditivos).toBe(9250);
    expect(r.executadoTotal).toBe(61690);
    expect(r.totalObra).toBe(101250);
    expect(r.diferenca).toBe(7190);
    expect(r.percentualExecutado).toBe(60.9);
    expect(r.percentualPago).toBe(53.8);
    expect(r.aditivosSemValor).toEqual([]);
  });

  it('aditivo sem valor conta zero e entra em aditivosSemValor', () => {
    const r = calcularExecutadoPago({ ...base, valores: { contrato: 92000, aditivos: [] }, totalPago: 54500 });
    expect(r.executadoTotal).toBe(52440);
    expect(r.totalObra).toBe(92000);
    expect(r.diferenca).toBe(-2060);
    expect(r.aditivosSemValor).toEqual([{ id: 'ad1', descricao: 'Pintura extra' }]);
  });

  it('aditivo com valor zero informado não é "sem valor"', () => {
    const r = calcularExecutadoPago({ ...base, valores: { contrato: 1000, aditivos: [{ aditivo_id: 'ad1', valor: 0 }] }, totalPago: 0 });
    expect(r.aditivosSemValor).toEqual([]);
  });

  it('expõe atividades de aditivo sem vínculo, que não entram no executado', () => {
    const r = calcularExecutadoPago({
      ...base,
      atividades: [...base.atividades, { peso: 5, percentual_concluido: 100, tipo_atividade: 'aditivo', aditivo_id: null }],
      valores: { contrato: 92000, aditivos: [{ aditivo_id: 'ad1', valor: 9250 }] },
      totalPago: 0,
    });
    expect(r.atividadesSemVinculo).toBe(1);
    expect(r.executadoTotal).toBe(61690);
  });

  it('sem valores não divide por zero', () => {
    const r = calcularExecutadoPago({ atividades: [], aditivos: [], valores: { contrato: null, aditivos: [] }, totalPago: 0, prazoContratual: 0 });
    expect(r.totalObra).toBe(0);
    expect(r.percentualExecutado).toBe(0);
    expect(r.percentualPago).toBe(0);
    expect(r.diferenca).toBe(0);
  });
});
