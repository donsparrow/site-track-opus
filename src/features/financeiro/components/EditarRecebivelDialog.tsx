import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatarDocumento } from '@/lib/documento';
import { useCategoriasFinanceiro } from '../hooks/useCategoriasFinanceiro';
import type { Parcela, ReceitaComObra } from '../types';
import CategoriaFinanceiroSelect from './CategoriaFinanceiroSelect';
import FormaPagamentoSelect from './FormaPagamentoSelect';

export interface EditarRecebivelValues { valor: number; data_vencimento: string; forma_pagamento: string | null; descricao: string; categoria_id: string }
export default function EditarRecebivelDialog({ parcela, receita, pending, onClose, onSubmit, onEditarCliente }: { parcela: Parcela; receita: ReceitaComObra; pending: boolean; onClose: () => void; onSubmit: (v: EditarRecebivelValues) => void; onEditarCliente: () => void }) {
  const [descricao, setDescricao] = useState(receita.descricao);
  const [categoria, setCategoria] = useState(receita.categoria_id);
  const [valor, setValor] = useState(String(parcela.valor));
  const [vencimento, setVencimento] = useState(parcela.data_vencimento);
  const [forma, setForma] = useState(parcela.forma_pagamento || receita.forma_pagamento || 'pix');
  const [confirmar, setConfirmar] = useState(false);
  const { data: categorias = [], isError, refetch } = useCategoriasFinanceiro(true);
  const numero = Number(valor);
  const valido = Number.isFinite(numero) && numero > 0 && !!descricao.trim() && !!vencimento && !!categoria && (categoria === receita.categoria_id || categorias.some(c => c.id === categoria && c.tipo === 'receita'));
  const salvar = () => { if (valido && !pending) onSubmit({ descricao: descricao.trim(), categoria_id: categoria, valor: Math.round(numero * 100) / 100, data_vencimento: vencimento, forma_pagamento: forma || null }); };
  return <><Dialog open onOpenChange={o => { if (!o && !pending) onClose(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Editar recebível</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!valido || pending) return; if (parcela.data_recebimento) setConfirmar(true); else salvar(); }}>
      {parcela.data_recebimento && <p className="text-sm text-muted-foreground">Esta parcela já foi recebida. O valor recebido também será corrigido.</p>}
      {receita.obra_id === null && <div className="rounded-md border p-3 text-sm space-y-1"><p>Cliente: {receita.cliente_nome || '—'}</p><p>CPF/CNPJ: {formatarDocumento(receita.cliente_documento || '') || '—'}</p><Button type="button" variant="link" className="px-0" disabled={pending} onClick={onEditarCliente}>Editar cliente</Button></div>}
      <fieldset disabled={pending} className="space-y-4">
        <div><Label htmlFor="recebivel-descricao">Descrição</Label><Input id="recebivel-descricao" value={descricao} onChange={e => setDescricao(e.target.value)} required /></div>
        <CategoriaFinanceiroSelect tipo="receita" categorias={categorias} value={categoria} onChange={setCategoria} preservarAtual={receita.categoria_id} disabled={pending} />
        {isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as categorias. <Button type="button" variant="link" onClick={() => refetch()}>Tentar novamente</Button></p>}
        <div><Label htmlFor="recebivel-valor">Valor (R$)</Label><Input id="recebivel-valor" type="number" min="0.01" step="0.01" value={valor} onChange={e => setValor(e.target.value)} required /></div>
        <div><Label htmlFor="recebivel-vencimento">Vencimento</Label><Input id="recebivel-vencimento" type="date" value={vencimento} onChange={e => setVencimento(e.target.value)} required /></div>
        <FormaPagamentoSelect value={forma} onChange={setForma} />
      </fieldset><Button type="submit" disabled={!valido || pending} className="w-full">{pending ? 'Salvando…' : 'Salvar alterações'}</Button>
    </form></DialogContent></Dialog>
    <AlertDialog open={confirmar} onOpenChange={setConfirmar}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Corrigir parcela recebida?</AlertDialogTitle><AlertDialogDescription>Esta parcela já foi recebida. O valor recebido também será corrigido.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={salvar} disabled={pending}>Confirmar correção</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}