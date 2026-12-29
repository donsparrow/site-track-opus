import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatarDocumento, normalizarDocumento, validarDocumento } from '@/lib/documento';
import type { ReceitaComObra } from '../types';
import { fmt } from '../utils';
import { somaValores, TOLERANCIA } from '../parcelasCalc';
import { useCategoriasFinanceiro } from '../hooks/useCategoriasFinanceiro';
import CategoriaFinanceiroSelect from './CategoriaFinanceiroSelect';
export interface EditarReceitaValues { descricao: string; valor_total: number; observacoes: string | null; categoria_id: string; cliente_nome?: string; cliente_documento?: string }
interface Props { receita: ReceitaComObra | null; open: boolean; onOpenChange: (open: boolean) => void; onSubmit: (values: EditarReceitaValues) => void; pending?: boolean }
export default function EditarReceitaDialog({ receita, open, onOpenChange, onSubmit, pending }: Props) {
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [clienteNome, setClienteNome] = useState('');
  const [documento, setDocumento] = useState('');
  const [docEditando, setDocEditando] = useState(false);
  const { data: categorias = [], isError, refetch } = useCategoriasFinanceiro(open);
  useEffect(() => {
    if (!receita) return;
    setDescricao(receita.descricao); setValor(String(receita.valor_total)); setObservacoes(receita.observacoes || ''); setCategoriaId(receita.categoria_id);
    setClienteNome(receita.cliente_nome || ''); setDocumento(receita.cliente_documento || ''); setDocEditando(false);
  }, [receita]);
  const somaParcelas = somaValores((receita?.parcelas ?? []).map(p => Number(p.valor)));
  const abaixo = parseFloat(valor) < somaParcelas - TOLERANCIA;
  const avulsa = receita?.obra_id === null;
  const docValido = ['cpf', 'cnpj'].includes(validarDocumento(documento));
  const valido = !abaixo && !!categoriaId && (categoriaId === receita?.categoria_id || categorias.some(c => c.id === categoriaId && c.tipo === 'receita')) && (!avulsa || (!!clienteNome.trim() && docValido));
  return <Dialog open={open} onOpenChange={v => { if (!pending) onOpenChange(v); }}><DialogContent className="max-h-[90dvh] overflow-y-auto">
    <DialogHeader><DialogTitle className="font-display">Editar Receita</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={e => {
      e.preventDefault(); if (!valido || pending) return;
      onSubmit({ descricao, valor_total: parseFloat(valor), observacoes: observacoes || null, categoria_id: categoriaId, ...(avulsa ? { cliente_nome: clienteNome.trim(), cliente_documento: normalizarDocumento(documento) } : {}) });
    }}>
      <CategoriaFinanceiroSelect tipo="receita" categorias={categorias} value={categoriaId} onChange={setCategoriaId} disabled={pending} preservarAtual={receita?.categoria_id} />
      {isError && <p className="text-sm text-destructive" role="alert">Não foi possível carregar as categorias. <Button type="button" variant="link" onClick={() => refetch()}>Tentar novamente</Button></p>}
      <fieldset disabled={pending} className="space-y-4">
        {avulsa && <><div><Label htmlFor="edit-rec-cliente">Cliente (nome) *</Label><Input id="edit-rec-cliente" value={clienteNome} onChange={e => setClienteNome(e.target.value)} required /></div><div><Label htmlFor="edit-rec-doc">CPF ou CNPJ *</Label><Input id="edit-rec-doc" value={formatarDocumento(documento)} onChange={e => setDocumento(e.target.value)} onFocus={() => setDocEditando(true)} onBlur={() => setDocEditando(false)} required />{documento && !docValido && !docEditando && <p role="alert" className="mt-1 text-sm text-destructive">CPF ou CNPJ inválido.</p>}</div></>}
        <div><Label htmlFor="edit-rec-desc">Descrição</Label><Input id="edit-rec-desc" value={descricao} onChange={e => setDescricao(e.target.value)} required /></div>
        <div><Label htmlFor="edit-rec-valor">Valor Total (R$)</Label><Input id="edit-rec-valor" type="number" step="0.01" min="0" value={valor} onChange={e => setValor(e.target.value)} required />{abaixo && <p className="text-sm text-destructive mt-1">O valor total não pode ser menor que a soma das parcelas já lançadas ({fmt(somaParcelas)}).</p>}</div>
        <div><Label htmlFor="edit-rec-obs">Observações</Label><Input id="edit-rec-obs" value={observacoes} onChange={e => setObservacoes(e.target.value)} /></div>
      </fieldset><Button type="submit" disabled={!valido || pending} className="w-full bg-accent text-accent-foreground hover:bg-accent/90">{pending ? 'Salvando…' : 'Salvar Alterações'}</Button>
    </form>
  </DialogContent></Dialog>;
}
