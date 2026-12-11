/** Chave única do comparativo "Executado × pago" (depende do usuário e do papel). */
export const fisicoFinanceiroKeys = {
  obra: (obraId: string, userId: string, role: string | null) => ['fisico-financeiro', obraId, userId, role] as const,
};
