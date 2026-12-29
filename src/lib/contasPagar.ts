export function contasPagar(despesas: { valor: number; status?: string; data_vencimento?: string | null }[], hoje: string) {
  const pendentes = despesas.filter(d => d.status === 'pendente');
  return {
    total: pendentes.reduce((s, d) => s + Number(d.valor), 0),
    quantidade: pendentes.length,
    vencidas: pendentes.filter(d => d.data_vencimento && d.data_vencimento < hoje).length,
  };
}