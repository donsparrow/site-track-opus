/** Query keys hierárquicas do módulo Financeiro. */
export const financeiroKeys = {
  all: ['financeiro'] as const,
  relatorio: (userId: string, role: string | null, empresaId: string | null, tipo: string, ...filtros: (string | number | boolean)[]) => ['financeiro-relatorios', userId, role, empresaId, tipo, ...filtros] as const,
  categorias: (userId: string, role: string | null, empresaId: string | null) => ['financeiro-categorias', userId, role, empresaId] as const,
  visaoGeral: (userId: string, role: string | null, inicio: string, fim: string, centro: string) =>
    ['financeiro-visao-geral', userId, role, inicio, fim, centro] as const,
  obras: (empresaId: string | null) => ['obras-financeiro', empresaId] as const,
  receitas: (empresaId: string | null, obraId: string) =>
    ['receitas', empresaId, obraId] as const,
  despesas: (empresaId: string | null, obraId: string) =>
    ['despesas', empresaId, obraId] as const,
  parcelasLista: (userId: string, role: string | null, empresaId: string | null, centro: string, obras: string[]) =>
    ['parcelas', 'lista', userId, role, empresaId, centro, obras] as const,
  parcelas: (receitaId: string | null) => ['parcelas', receitaId] as const,
  parcelasRecebidas: (empresaId: string | null, obraId: string) =>
    ['parcelas-recebidas', empresaId, obraId] as const,
  parcelasEmAberto: (userId: string, role: string | null, obraId: string) =>
    ['parcelas-em-aberto-financeiro', userId, role, obraId] as const,
  anexos: (empresaId: string | null) => ['financeiro-anexos', empresaId] as const,
};

/** Prefixos usados para invalidação ampla após mutações. */
export const financeiroPrefixes = {
  relatorios: ['financeiro-relatorios'] as const,
  visaoGeral: ['financeiro-visao-geral'] as const,
  receitas: ['receitas'] as const,
  despesas: ['despesas'] as const,
  parcelas: ['parcelas'] as const,
  parcelasRecebidas: ['parcelas-recebidas'] as const,
  anexos: ['financeiro-anexos'] as const,
};
