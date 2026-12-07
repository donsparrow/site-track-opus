import { describe, it, expect } from 'vitest';
import { normalizarContrato, contratoValido, chaveOrdemContrato } from './contrato';

describe('contrato da obra', () => {
  it('mantém 807/2026 e considera válido', () => {
    expect(normalizarContrato('807/2026')).toBe('807/2026');
    expect(contratoValido('807/2026')).toBe(true);
  });
  it('ano com 2 dígitos vira 4', () => {
    expect(normalizarContrato('807/26')).toBe('807/2026');
  });
  it('aceita hífen como separador', () => {
    expect(normalizarContrato('807-2026')).toBe('807/2026');
  });
  it('remove espaços nas pontas e no meio', () => {
    expect(normalizarContrato(' 807 / 2026 ')).toBe('807/2026');
  });
  it('mantém zeros à esquerda do número', () => {
    expect(normalizarContrato('045/2026')).toBe('045/2026');
    expect(contratoValido('045/2026')).toBe(true);
  });
  it('"abc" é inválido e fica só sem os espaços das pontas', () => {
    expect(contratoValido('abc')).toBe(false);
    expect(normalizarContrato('  abc ')).toBe('abc');
    expect(chaveOrdemContrato('abc')).toBeNull();
    expect(chaveOrdemContrato(null)).toBeNull();
  });
  it('95/2027 ordena depois de 807/2026', () => {
    expect(chaveOrdemContrato('95/2027')!).toBeGreaterThan(chaveOrdemContrato('807/2026')!);
  });
  it('só dígitos com ano de 4 dígitos: 8062026 vira 806/2026', () => {
    expect(normalizarContrato('8062026')).toBe('806/2026');
  });
  it('só dígitos com ano de 2 dígitos: 80726 vira 807/2026', () => {
    expect(normalizarContrato('80726')).toBe('807/2026');
  });
  it('só dígitos mantém zeros à esquerda: 0452026 vira 045/2026', () => {
    expect(normalizarContrato('0452026')).toBe('045/2026');
  });
  it('12 continua inválido', () => {
    expect(normalizarContrato('12')).toBe('12');
    expect(contratoValido('12')).toBe(false);
  });
});
