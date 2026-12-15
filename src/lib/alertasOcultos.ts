/** Regras de adiar/dispensar alertas do Dashboard (datas yyyy-mm-dd no fuso local). */

export interface AlertaDispensado {
  alerta_chave: string;
  /** null = dispensado; com data = adiado até essa data */
  adiado_ate: string | null;
}

/** Oculto quando dispensado (sem data) ou adiado para uma data posterior a hoje. */
export function alertaOculto(reg: AlertaDispensado | undefined, hoje: string): boolean {
  if (!reg) return false;
  return reg.adiado_ate === null || reg.adiado_ate > hoje;
}

/** Soma dias a uma data yyyy-mm-dd sem passar por UTC. */
export function somarDias(dataISO: string, dias: number): string {
  const [a, m, d] = dataISO.split('-').map(Number);
  const dt = new Date(a, m - 1, d + dias);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
