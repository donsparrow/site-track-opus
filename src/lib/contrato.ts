/** Número do contrato da obra no formato número/ano (ex.: 807/2026). */

/**
 * "807-26", "807.2026", " 807 / 2026 " → "807/2026". Zeros à esquerda do número são mantidos.
 * Fora do padrão, devolve o texto só sem os espaços das pontas.
 */
export function normalizarContrato(v: string): string {
  const texto = v ?? '';
  const m = /^(\d+)[/\-.](\d{2}|\d{4})$/.exec(texto.replace(/\s+/g, ''));
  if (!m) return texto.trim();
  const ano = m[2].length === 2 ? String(2000 + Number(m[2])) : m[2];
  return `${m[1]}/${ano}`;
}

/** Verdadeiro quando o valor normalizado tem de 1 a 6 dígitos, barra e 4 dígitos. */
export function contratoValido(v: string): boolean {
  return /^\d{1,6}\/\d{4}$/.test(normalizarContrato(v));
}

/** Chave numérica de ordenação: ano × 1.000.000 + número; nulo quando vazio ou inválido. */
export function chaveOrdemContrato(v: string | null): number | null {
  if (!v || !contratoValido(v)) return null;
  const [numero, ano] = normalizarContrato(v).split('/');
  return Number(ano) * 1_000_000 + Number(numero);
}
