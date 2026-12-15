import { describe, expect, it } from 'vitest';
import { alertaOculto, somarDias } from './alertasOcultos';

const HOJE = '2026-12-15';

describe('alertaOculto', () => {
  it('sem registro o alerta aparece', () => {
    expect(alertaOculto(undefined, HOJE)).toBe(false);
  });
  it('dispensado (sem data) fica oculto', () => {
    expect(alertaOculto({ alerta_chave: 'x', adiado_ate: null }, HOJE)).toBe(true);
  });
  it('adiado até amanhã fica oculto hoje e volta amanhã', () => {
    const reg = { alerta_chave: 'x', adiado_ate: somarDias(HOJE, 1) };
    expect(alertaOculto(reg, HOJE)).toBe(true);
    expect(alertaOculto(reg, '2026-12-16')).toBe(false);
  });
  it('adiado para data já passada aparece', () => {
    expect(alertaOculto({ alerta_chave: 'x', adiado_ate: '2026-12-10' }, HOJE)).toBe(false);
  });
});

describe('somarDias', () => {
  it('soma 1 e 7 dias, virando mês e ano', () => {
    expect(somarDias(HOJE, 1)).toBe('2026-12-16');
    expect(somarDias(HOJE, 7)).toBe('2026-12-22');
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
});
