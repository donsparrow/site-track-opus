import type { ReceitaComObra } from './types';

/** Use the loaded installment count, not potentially outdated payment metadata. */
export const edicaoParcelaUnica = (receita: ReceitaComObra) => receita.parcelas?.length === 1;

export function formaPagamentoContrato(forma: string | null) {
  switch (forma?.toLowerCase()) {
    case 'avista':
    case 'à vista': return 'À vista';
    case 'parcelado': return 'Parcelado';
    default: return forma;
  }
}