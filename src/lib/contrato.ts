/** Número do contrato da obra no formato número/ano (ex.: 807/2026). */

/**
 * "807-26", "807.2026", " 807 / 2026 " → "807/2026". Zeros à esquerda do número são mantidos.
 * Só dígitos: "8062026" → "806/2026" (4 últimos são o ano quando começam com 20); senão
 * "80726" → "807/2026" (2 últimos são o ano). Com menos de 3 dígitos fica como está.
 * Fora do padrão, devolve o texto só sem os espaços das pontas.
 */
export function normalizarContrato(v: string): string {
  const texto = v ?? '';
  const semEspacos = texto.replace(/\s+/g, '');
  const m = /^(\d+)[/\-.](\d{2}|\d{4})$/.exec(semEspacos);
  if (!m) {
    // Somente dígitos, sem separador: os últimos dígitos são o ano.
    if (/^\d+$/.test(semEspacos)) {
      const n = semEspacos.length;
      if (n >= 5 && semEspacos.slice(-4).startsWith('20')) {
        return `${semEspacos.slice(0, -4)}/${semEspacos.slice(-4)}`;
      }
      if (n >= 3) {
        return `${semEspacos.slice(0, -2)}/${2000 + Number(semEspacos.slice(-2))}`;
      }
    }
    return texto.trim();
  }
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
