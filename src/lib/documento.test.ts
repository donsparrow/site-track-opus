import { describe, it, expect } from 'vitest';
import { normalizarDocumento, formatarDocumento, validarDocumento } from './documento';

describe('validarDocumento', () => {
  it('aceita CNPJ numérico válido', () => {
    expect(validarDocumento('11.222.333/0001-81')).toBe('cnpj');
  });
  it('rejeita CNPJ numérico com dígito verificador errado', () => {
    expect(validarDocumento('11.222.333/0001-82')).toBe('invalido');
  });
  it('aceita CPF válido', () => {
    expect(validarDocumento('529.982.247-25')).toBe('cpf');
  });
  it('rejeita CPF com dígito verificador errado', () => {
    expect(validarDocumento('529.982.247-26')).toBe('invalido');
  });
  it('aceita o CNPJ alfanumérico de exemplo da Receita', () => {
    expect(validarDocumento('12.ABC.345/01DE-35')).toBe('cnpj');
  });
  it('rejeita sequências repetidas', () => {
    expect(validarDocumento('11111111111')).toBe('invalido');
    expect(validarDocumento('00000000000000')).toBe('invalido');
  });
  it('trata vazio e tamanho incompleto', () => {
    expect(validarDocumento('')).toBe('vazio');
    expect(validarDocumento(null)).toBe('vazio');
    expect(validarDocumento('123')).toBe('invalido');
  });
});

describe('normalizarDocumento e formatarDocumento', () => {
  it('normaliza sem pontuação, em maiúsculas e com no máximo 14 caracteres', () => {
    expect(normalizarDocumento('12.abc.345/01de-35999')).toBe('12ABC34501DE35');
  });
  it('aplica máscara de CPF, inclusive parcial', () => {
    expect(formatarDocumento('52998224725')).toBe('529.982.247-25');
    expect(formatarDocumento('5299')).toBe('529.9');
  });
  it('aplica máscara de CNPJ, inclusive alfanumérico e parcial', () => {
    expect(formatarDocumento('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatarDocumento('12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(formatarDocumento('12ABC3')).toBe('12.ABC.3');
  });
  it('devolve vazio para null', () => {
    expect(formatarDocumento(null)).toBe('');
  });
});
