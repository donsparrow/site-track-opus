const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatarBRL = (v: number) => BRL.format(v || 0);

/** Máscara ao digitar: só dígitos, os dois últimos são centavos ("123456" → "1.234,56"). Vazio continua vazio. */
export function mascararMoeda(texto: string): string {
  const digitos = (texto || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 14);
  if (!digitos) return '';
  return NUM.format(Number(digitos) / 100);
}

/** Texto mascarado → número; vazio → null. */
export function lerMoeda(texto: string): number | null {
  const digitos = (texto || '').replace(/\D/g, '');
  if (!digitos) return null;
  return Number(digitos) / 100;
}

/** Número salvo → texto do campo; nulo → vazio. */
export const moedaParaCampo = (v: number | null | undefined) => (v == null ? '' : NUM.format(Number(v)));
