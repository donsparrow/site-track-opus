import { supabase } from '@/integrations/supabase/client';
import { calcBusinessDays } from './dias';
import { hojeLocal } from './dataLocal';
import { calcularProgressoOriginal, type AtividadeProgresso } from './progressoFisico';
import {
  prazoContratualBase,
  datasUteisParadas,
  calcularPrazoConsumido,
  calcularProgressoGlobal,
  type ProgressoPorAditivo,
} from './prazoObra';

export { calcBusinessDays };


export interface PrazosRelatorio {
  contratual: number;
  /** Dias parados no período do relatório. */
  parados: number;
  /** Dias parados cumulativos de toda a obra até o fim do relatório (ausente em snapshots antigos). */
  paradosTotal?: number;
  ajustado: number;
  trabalhados: number;
  saldo: number;
  dataInicioReal: string;
  /** Início contratual da obra; só existe quando difere do início da contagem do prazo (ausente em snapshots antigos). */
  inicioContratual?: string;
  /** Justificativa da diferença de início (ausente em snapshots antigos). */
  motivoInicioPrazo?: string;
  percentualTempo: number;
  percentualExecutado: number;
  /** Soma dos dias de aditivos (ausente em snapshots antigos). */
  diasAditivos?: number;
  /** Prazo contratual sem aditivos (ausente em snapshots antigos). */
  contratualBase?: number;
  /** Dias úteis do início real até o fim do relatório. */
  decorridos?: number;
  /** % do escopo original (presença = "dado novo"). */
  percentualContrato?: number;
  percentualAditivos?: number;
  progressoPorAditivo?: ProgressoPorAditivo[];
}

export interface DadosRelatorio {
  diarios: any[];
  equipe: any[];
  atividades: any[];
  materiais: any[];
  ocorrencias: any[];
  imagens: any[];
  paralisacoes: any[];
  cronograma: any[];
  aditivos: any[];
  planejamentoConfigurado: boolean;
  prazos: PrazosRelatorio;
  /** Presente só em relatório assinado com snapshot congelado: números a imprimir sem recalcular. */
  congelado?: { progresso_geral: number; progresso_fisico: number } | null;
  /** true quando os aditivos vieram do snapshot congelado (assinado com detalhe). */
  aditivosCongelados?: boolean;
  /** Maior % de cada atividade em diários anteriores ao período (chave: chaveAtividadeDiario). */
  baselineAtividades?: Record<string, number> | null;
}

/** Chave de agrupamento de registros de diário por atividade. */
export function chaveAtividadeDiario(a: { cronograma_atividade_id?: string | null; descricao?: string | null }): string {
  return a.cronograma_atividade_id ? a.cronograma_atividade_id : `d:${(a.descricao || '').trim().toLowerCase()}`;
}

/** Barra "Progresso Geral" do PDF — regra canônica (escopo original). */
export function calcularProgressoGeralPdf(cronograma: AtividadeProgresso[]): number {
  return calcularProgressoOriginal(cronograma);
}

interface SnapshotCongelado {
  cronograma: any[];
  progresso_geral: number;
  progresso_fisico: number;
  prazos?: PrazosRelatorio;
  prazos_congelados?: boolean;
  aditivos?: any[];
}

function snapshotUtilizavel(s: any): s is SnapshotCongelado {
  return !!s && Array.isArray(s.cronograma)
    && typeof s.progresso_geral === 'number'
    && typeof s.progresso_fisico === 'number';
}

/** Relatório assinado → snapshot congelado mais recente; caso contrário null (cálculo ao vivo). */
async function buscarSnapshotCongelado(relatorioId: string): Promise<SnapshotCongelado | null> {
  try {
    const { data: rel } = await supabase.from('relatorios').select('status').eq('id', relatorioId).maybeSingle();
    if (rel?.status !== 'assinado') return null;
    const { data: versoes } = await supabase
      .from('relatorio_versoes')
      .select('snapshot_dados, numero_versao')
      .eq('relatorio_id', relatorioId)
      .not('snapshot_dados', 'is', null)
      .order('numero_versao', { ascending: false })
      .limit(1);
    const snap = versoes?.[0]?.snapshot_dados;
    return snapshotUtilizavel(snap) ? snap : null;
  } catch {
    return null;
  }
}

/**
 * Carrega e consolida todos os dados necessários para exibir/gerar um relatório.
 * Usado tanto na tela de edição quanto no download direto pela listagem,
 * garantindo que o PDF seja idêntico nos dois caminhos.
 * Relatório assinado com snapshot congelado usa cronograma/progresso do snapshot.
 */
export async function carregarDadosRelatorio(
  obraId: string,
  inicio: string,
  fim: string,
  opts?: { relatorioId?: string | null },
): Promise<DadosRelatorio> {
  const vivo = await carregarDadosAoVivo(obraId, inicio, fim, opts);
  if (!opts?.relatorioId) return vivo;
  const snap = await buscarSnapshotCongelado(opts.relatorioId);
  if (!snap) return vivo;
  // Assinado sem a marca prazos_congelados nunca recebe os campos da regra nova.
  const CAMPOS_NOVOS = ["decorridos", "percentualContrato", "percentualAditivos", "progressoPorAditivo", "inicioContratual", "motivoInicioPrazo"];
  const semCamposNovos = (p: any) => {
    const c = { ...p };
    for (const k of CAMPOS_NOVOS) delete c[k];
    return c;
  };
  const vivoLegado = semCamposNovos(vivo.prazos);
  const prazosBase =
    snap.prazos_congelados && snap.prazos
      ? snap.prazos
      : snap.prazos
        ? semCamposNovos({ ...vivoLegado, ...snap.prazos })
        : vivoLegado;
  const aditivosCongelados = Array.isArray(snap.aditivos);
  return {
    ...vivo,
    aditivos: aditivosCongelados ? snap.aditivos! : vivo.aditivos,
    aditivosCongelados,
    cronograma: snap.cronograma,
    planejamentoConfigurado: snap.cronograma.length > 0,
    prazos: { ...prazosBase, percentualExecutado: snap.progresso_fisico },
    congelado: { progresso_geral: snap.progresso_geral, progresso_fisico: snap.progresso_fisico },
  };
}

async function carregarDadosAoVivo(
  obraId: string,
  inicio: string,
  fim: string,
  opts?: { relatorioId?: string | null },
): Promise<DadosRelatorio> {
  // Diários: prioriza os vinculados ao relatório, com fallback pelo período
  let dList: any[] = [];
  if (opts?.relatorioId) {
    const { data } = await supabase
      .from('diario_obra')
      .select('*')
      .eq('relatorio_id', opts.relatorioId)
      .order('data');
    dList = data || [];
  }
  if (dList.length === 0 && inicio && fim) {
    const { data } = await supabase
      .from('diario_obra')
      .select('*')
      .eq('obra_id', obraId)
      .gte('data', inicio)
      .lte('data', fim)
      .order('data');
    dList = data || [];
  }

  const diarioIds = dList.map((d) => d.id);
  const empty = { data: [] } as any;

  const [eq, at, mt, oc, im, pa] = diarioIds.length
    ? await Promise.all([
        supabase.from('diario_equipe').select('*').in('diario_id', diarioIds),
        supabase.from('diario_atividades').select('*').in('diario_id', diarioIds),
        supabase.from('diario_materiais').select('*').in('diario_id', diarioIds),
        supabase.from('diario_ocorrencias').select('*').in('diario_id', diarioIds),
        supabase.from('diario_imagens').select('*').in('diario_id', diarioIds),
        supabase.from('diario_paralisacoes').select('*').in('diario_id', diarioIds),
      ])
    : [empty, empty, empty, empty, empty, empty];

  // Cronograma da obra
  const { data: cronData } = await supabase
    .from('cronograma')
    .select('id')
    .eq('obra_id', obraId)
    .maybeSingle();

  let cronogramaAtivs: any[] = [];
  if (cronData) {
    const { data: cr } = await supabase
      .from('cronograma_atividades')
      .select('nome_atividade, data_inicio, data_fim, percentual_concluido, status, peso, tipo_atividade, aditivo_id')
      .eq('cronograma_id', cronData.id)
      .order('ordem');
    cronogramaAtivs = cr || [];
  }
  const planejamentoConfigurado = cronogramaAtivs.length > 0;

  // Primeiro diário da obra (não apenas do período) = início real
  const { data: primeiroDiario } = await supabase
    .from('diario_obra')
    .select('data')
    .eq('obra_id', obraId)
    .order('data', { ascending: true })
    .limit(1)
    .maybeSingle();

  // Prazo contratual da obra + aditivos
  const { data: obra } = await supabase
    .from('obras')
    .select('prazo_contratual_dias, data_inicio, data_fim_prevista, data_inicio_prazo, data_inicio_prazo_motivo')
    .eq('id', obraId)
    .maybeSingle();

  // Marco zero do prazo: data definida na obra; sem ela, o primeiro diário. Marco futuro = não iniciada.
  const marcoPrazo = (obra?.data_inicio_prazo as string | null) || null;
  const dataInicioReal: string = marcoPrazo
    ? (marcoPrazo > hojeLocal() ? '' : marcoPrazo)
    : (primeiroDiario?.data || '');

  // Nota de transparência: só quando a contagem começou em data diferente do início contratual.
  const inicioContratualObra = (obra?.data_inicio as string | null) || null;
  const notaInicioAplica = !!dataInicioReal && dataInicioReal === marcoPrazo && !!inicioContratualObra && inicioContratualObra !== marcoPrazo;
  const motivoInicioPrazo = notaInicioAplica ? ((obra?.data_inicio_prazo_motivo as string | null) || '').trim() : '';

  const prazoBase = prazoContratualBase(obra || {});

  const { data: aditivosRows } = await supabase
    .from('obra_aditivos' as any)
    .select('*')
    .eq('obra_id', obraId);
  const aditivos = (aditivosRows as any[]) || [];
  const diasAditivos = aditivos.reduce((s, a) => s + (a.dias_adicionais || 0), 0);
  const prazoContratual = prazoBase + diasAditivos;

  // Dias parados NO PERÍODO: datas úteis distintas das paralisações dos diários do relatório.
  const inicioParados = inicio || dList[0]?.data || dataInicioReal;
  const diasParadosPeriodo =
    inicioParados && fim ? datasUteisParadas(pa.data || [], inicioParados, fim).size : 0;

  // Dias parados TOTAL da obra (cumulativo até o fim do relatório), datas úteis distintas.
  let diasParadosTotal = 0;
  if (fim && dataInicioReal) {
    const { data: diariosAteFim } = await supabase
      .from('diario_obra')
      .select('id')
      .eq('obra_id', obraId)
      .lte('data', fim);
    const idsAteFim = (diariosAteFim || []).map((d: any) => d.id);
    if (idsAteFim.length) {
      const { data: paralAteFim } = await supabase
        .from('diario_paralisacoes')
        .select('data_inicio, data_fim')
        .in('diario_id', idsAteFim);
      diasParadosTotal = datasUteisParadas((paralAteFim as any[]) || [], dataInicioReal, fim).size;
    }
  }
  const diasDecorridos = dataInicioReal && fim ? calcBusinessDays(dataInicioReal, fim) : 0;
  const diasTrabalhados = Math.max(0, diasDecorridos - diasParadosTotal);
  const prazoAjustado = prazoContratual + diasParadosTotal;
  const saldoPrazo = prazoContratual - diasTrabalhados;
  const percentualTempo = calcularPrazoConsumido(diasDecorridos, diasParadosTotal, prazoContratual).percentual;

  const prog = calcularProgressoGlobal(cronogramaAtivs, aditivos, prazoBase);
  const percentualExecutado = prog.global;

  // Baseline das atividades (X): maior % em diários da obra ANTES do início do período.
  // Chave = cronograma_atividade_id ou "d:" + descrição. null se não puder ser obtido.
  let baselineAtividades: Record<string, number> | null = null;
  const inicioPeriodo = inicio || dList[0]?.data || '';
  if (inicioPeriodo) {
    try {
      const { data: antes, error: e1 } = await supabase
        .from('diario_obra')
        .select('id')
        .eq('obra_id', obraId)
        .lt('data', inicioPeriodo);
      if (e1) throw e1;
      const idsAntes = (antes || []).map((d: any) => d.id);
      const base: Record<string, number> = {};
      if (idsAntes.length) {
        const { data: atAntes, error: e2 } = await supabase
          .from('diario_atividades')
          .select('cronograma_atividade_id, descricao, percentual')
          .in('diario_id', idsAntes);
        if (e2) throw e2;
        (atAntes || []).forEach((a: any) => {
          const k = chaveAtividadeDiario(a);
          base[k] = Math.max(base[k] ?? 0, Number(a.percentual) || 0);
        });
      }
      baselineAtividades = base;
    } catch {
      baselineAtividades = null;
    }
  }

  return {
    diarios: dList,
    equipe: eq.data || [],
    atividades: at.data || [],
    materiais: mt.data || [],
    ocorrencias: oc.data || [],
    imagens: (im.data || []).map((img: any) => ({
      ...img,
      data_diario: dList.find((d) => d.id === img.diario_id)?.data ?? null,
    })),
    paralisacoes: pa.data || [],
    cronograma: cronogramaAtivs,
    aditivos,
    planejamentoConfigurado,
    baselineAtividades,
    prazos: {
      contratual: prazoContratual,
      parados: diasParadosPeriodo,
      paradosTotal: diasParadosTotal,
      ajustado: prazoAjustado,
      trabalhados: diasTrabalhados,
      saldo: saldoPrazo,
      dataInicioReal,
      ...(notaInicioAplica ? { inicioContratual: inicioContratualObra as string } : {}),
      ...(motivoInicioPrazo ? { motivoInicioPrazo } : {}),
      percentualTempo,
      percentualExecutado,
      diasAditivos,
      contratualBase: prazoContratual - diasAditivos,
      decorridos: diasDecorridos,
      percentualContrato: prog.contrato,
      percentualAditivos: prog.aditivos,
      progressoPorAditivo: prog.porAditivo,
    },
  };
}
