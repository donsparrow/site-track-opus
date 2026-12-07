/** CPF/CNPJ (inclusive CNPJ alfanumérico, vigente desde jul/2026). */

/** Remove pontuação, passa para maiúsculas e limita a 14 caracteres. */
export function normalizarDocumento(v: string): string {
  return (v ?? '').replace(/[^0-9a-zA-Z]/g, '').toUpperCase().slice(0, 14);
}

/** Máscara de CPF (até 11 números) ou de CNPJ, parcial enquanto o usuário digita. */
export function formatarDocumento(v: string | null): string {
  const n = normalizarDocumento(v ?? '');
  if (!n) return '';
  if (n.length <= 11 && /^\d+$/.test(n)) {
    let out = n.slice(0, 3);
    if (n.length > 3) out += '.' + n.slice(3, 6);
    if (n.length > 6) out += '.' + n.slice(6, 9);
    if (n.length > 9) out += '-' + n.slice(9, 11);
    return out;
  }
  let out = n.slice(0, 2);
  if (n.length > 2) out += '.' + n.slice(2, 5);
  if (n.length > 5) out += '.' + n.slice(5, 8);
  if (n.length > 8) out += '/' + n.slice(8, 12);
  if (n.length > 12) out += '-' + n.slice(12, 14);
  return out;
}

const todosIguais = (s: string) => s.split('').every(c => c === s[0]);

function cpfValido(n: string): boolean {
  if (todosIguais(n)) return false;
  const dv = (len: number) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(n[i]) * (len + 1 - i);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return dv(9) === Number(n[9]) && dv(10) === Number(n[10]);
}

const PESOS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function cnpjValido(n: string): boolean {
  if (todosIguais(n)) return false;
  const dv = (base: string, pesos: number[]) => {
    let soma = 0;
    for (let i = 0; i < pesos.length; i++) soma += (base.charCodeAt(i) - 48) * pesos[i];
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = dv(n.slice(0, 12), PESOS_1);
  const d2 = dv(n.slice(0, 12) + d1, PESOS_2);
  return d1 === Number(n[12]) && d2 === Number(n[13]);
}

export function validarDocumento(v: string | null): 'cpf' | 'cnpj' | 'invalido' | 'vazio' {
  const n = normalizarDocumento(v ?? '');
  if (!n) return 'vazio';
  if (/^\d{11}$/.test(n)) return cpfValido(n) ? 'cpf' : 'invalido';
  if (/^[0-9A-Z]{12}\d{2}$/.test(n)) return cnpjValido(n) ? 'cnpj' : 'invalido';
  return 'invalido';
}
