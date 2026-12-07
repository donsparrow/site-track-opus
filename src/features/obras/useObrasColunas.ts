import { useSyncExternalStore } from 'react';

export const COLUNAS_OBRAS = [
  { id: 'cliente', rotulo: 'Cliente' },
  { id: 'cpf_cnpj', rotulo: 'CPF/CNPJ' },
  { id: 'contrato', rotulo: 'Contrato' },
  { id: 'endereco', rotulo: 'Endereço' },
  { id: 'responsavel', rotulo: 'Responsável técnico' },
  { id: 'crea_cau', rotulo: 'CREA/CAU' },
  { id: 'inicio', rotulo: 'Início' },
  { id: 'termino', rotulo: 'Término' },
  { id: 'prazo', rotulo: 'Prazo (dias úteis)' },
  { id: 'status', rotulo: 'Status' },
] as const;

export type ColunaObraId = (typeof COLUNAS_OBRAS)[number]['id'];

export const COLUNAS_OBRAS_PADRAO: ColunaObraId[] = ['cliente', 'endereco', 'inicio', 'termino', 'prazo', 'status'];

const KEY = 'gp-obras-colunas';
const listeners = new Set<() => void>();

/** Mantém só ids conhecidos, sempre na ordem fixa de COLUNAS_OBRAS. */
function ordenar(ids: readonly string[]): ColunaObraId[] {
  return COLUNAS_OBRAS.map(c => c.id).filter(id => ids.includes(id));
}

export function lerColunasSalvas(bruto: string | null): ColunaObraId[] {
  try {
    const v = JSON.parse(bruto ?? '');
    if (!Array.isArray(v)) return COLUNAS_OBRAS_PADRAO;
    const ids = ordenar(v.filter(x => typeof x === 'string'));
    return ids.length ? ids : COLUNAS_OBRAS_PADRAO;
  } catch {
    return COLUNAS_OBRAS_PADRAO;
  }
}

function read(): ColunaObraId[] {
  try {
    return lerColunasSalvas(localStorage.getItem(KEY));
  } catch {
    return COLUNAS_OBRAS_PADRAO;
  }
}

let visiveis = read();

function gravar(ids: ColunaObraId[]) {
  visiveis = ids;
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* ignore */ }
  listeners.forEach(l => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

function alternar(id: ColunaObraId) {
  gravar(ordenar(visiveis.includes(id) ? visiveis.filter(x => x !== id) : [...visiveis, id]));
}

function restaurarPadrao() {
  gravar(COLUNAS_OBRAS_PADRAO);
}

export function useObrasColunas() {
  const atual = useSyncExternalStore(subscribe, () => visiveis, () => COLUNAS_OBRAS_PADRAO);
  return { visiveis: atual, alternar, restaurarPadrao };
}
