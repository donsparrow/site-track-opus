import { calcularProgressoGlobal } from '@/lib/prazoObra';

export interface AtividadeFF {
  peso?: number | null;
  percentual_concluido?: number | null;
  tipo_atividade?: string | null;
  aditivo_id?: string | null;
}
export interface AditivoFF { id: string; descricao: string; dias_adicionais: number }
export interface ValoresFF {
  contrato: number | null;
  aditivos: { aditivo_id: string; valor: number }[];
}
export interface AditivoExecutado { id: string; descricao: string; progresso: number; valor: number; executado: number; semValor: boolean }

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const pct1 = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 1000) / 10 : 0);

/** Comparativo "Executado × pago": o progresso vem da regra canônica (prazoObra), aqui só entra o dinheiro. */
export function calcularExecutadoPago({ atividades, aditivos, valores, totalPago, prazoContratual }: {
  atividades: AtividadeFF[];
  aditivos: AditivoFF[];
  valores: ValoresFF;
  totalPago: number;
  prazoContratual: number;
}) {
  const progresso = calcularProgressoGlobal(atividades, aditivos, prazoContratual || 0);
  const valorContrato = Number(valores.contrato) || 0;
  const porId = new Map(valores.aditivos.map((v) => [v.aditivo_id, Number(v.valor) || 0]));

  const porAditivo: AditivoExecutado[] = progresso.porAditivo.map((a) => {
    const semValor = !porId.has(a.id);
    const valor = semValor ? 0 : (porId.get(a.id) as number);
    return { id: a.id, descricao: a.descricao, progresso: a.progresso, valor, executado: r2((a.progresso / 100) * valor), semValor };
  });

  const executadoContrato = r2((progresso.contrato / 100) * valorContrato);
  const executadoAditivos = r2(porAditivo.reduce((s, a) => s + a.executado, 0));
  const executadoTotal = r2(executadoContrato + executadoAditivos);
  const totalObra = r2(valorContrato + porAditivo.reduce((s, a) => s + a.valor, 0));
  const pago = r2(Number(totalPago) || 0);

  return {
    progressoContrato: progresso.contrato,
    valorContrato,
    executadoContrato,
    executadoAditivos,
    executadoTotal,
    totalObra,
    totalPago: pago,
    diferenca: r2(executadoTotal - pago),
    percentualExecutado: pct1(executadoTotal, totalObra),
    percentualPago: pct1(pago, totalObra),
    porAditivo,
    aditivosSemValor: porAditivo.filter((a) => a.semValor).map((a) => ({ id: a.id, descricao: a.descricao })),
    atividadesSemVinculo: progresso.atividadesSemVinculo,
  };
}

export type ExecutadoPago = ReturnType<typeof calcularExecutadoPago>;
