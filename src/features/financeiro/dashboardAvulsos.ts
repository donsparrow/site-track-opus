import type { ParcelaItem } from '@/hooks/useDashboardData';
export function parcelaAvulsaDashboard(p: {id:string;valor:number;status:string;data_vencimento:string;data_recebimento:string|null;receita_id:string;numero_parcela:number;receitas:{cliente_nome:string|null;numero_parcelas:number}}): ParcelaItem {
  return {id:p.id,valor:Number(p.valor),status:p.status,data_vencimento:p.data_vencimento,data_recebimento:p.data_recebimento,receita_id:p.receita_id,obra_id:null,obra_nome:`J&A Administrativo${p.receitas.cliente_nome?' · '+p.receitas.cliente_nome:''}`,numero_parcela:p.numero_parcela,total_parcelas:p.receitas.numero_parcelas};
}
