/** Data de hoje ('YYYY-MM-DD') no fuso de Brasília. */
export function hojeLocal(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

/** true quando a data ('YYYY-MM-DD') é posterior a hoje em Brasília. */
export function isDataFutura(data: string): boolean {
  return data > hojeLocal();
}

/** 'aaaa-mm-dd' → 'dd/mm/aaaa'; vazio ou null → '—'. Sem new Date(), para não deslocar o fuso. */
export function formatarDataBR(iso: string | null): string {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
}
