import { describe, expect, it } from 'vitest';
import { lerMoeda, mascararMoeda, moedaParaCampo } from './moeda';

describe('moeda', () => {
  it('mascara os dígitos com centavos', () => {
    expect(mascararMoeda('9200000')).toBe('92.000,00');
    expect(mascararMoeda('5')).toBe('0,05');
    expect(mascararMoeda('abc')).toBe('');
  });
  it('lê o valor digitado e devolve null quando vazio', () => {
    expect(lerMoeda('92.000,00')).toBe(92000);
    expect(lerMoeda('9.250,50')).toBe(9250.5);
    expect(lerMoeda('')).toBeNull();
  });
  it('vai e volta do campo sem perder centavos', () => {
    expect(lerMoeda(mascararMoeda(moedaParaCampo(1234.5)))).toBe(1234.5);
    expect(moedaParaCampo(null)).toBe('');
  });
});
