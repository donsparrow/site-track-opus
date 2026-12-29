import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import FormaPagamentoSelect from './FormaPagamentoSelect';
import CategoriaFinanceiroSelect from './CategoriaFinanceiroSelect';
import CentroLancamentoSelect from './CentroLancamentoSelect';
import { useCategoriasFinanceiro } from '../hooks/useCategoriasFinanceiro';
import { useObrasFinanceiro } from '../hooks/useObrasFinanceiro';
import { tipoLegadoCategoria } from '../lancamento';
import type { DespesaComObra } from '../types';
export interface EditarDespesaValues {
  valor: number; descricao: string; data: string; tipo: string; categoria_id: string; obra_id: string | null;
  forma_pagamento: string | null; tipo_pagamento: string; data_vencimento: string | null;
}
interface Props { despesa: DespesaComObra | null; open: boolean; onOpenChange: (open: boolean) => void; onSubmit: (values: EditarDespesaValues) => void; pending?: boolean }
export default function EditarDespesaDialog({ despesa, open, onOpenChange, onSubmit, pending }: Props) {
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [data, setData] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [obraId, setObraId] = useState<string | null>(null);
  const [formaPgto, setFormaPgto] = useState('pix');
  const [tipoPgto, setTipoPgto] = useState('avista');
  const [dataVencimento, setDataVencimento] = useState('');
  const { data: categorias = [], isError, refetch } = useCategoriasFinanceiro(open);
  const { obras } = useObrasFinanceiro();
  const automatico = !!(despesa?.fechamento_id || despesa?.manutencao_id);
  const categoria = categorias.find(c => c.id === categoriaId && c.tipo === 'despesa');
  useEffect(() => {
    if (!despesa) return;
    setValor(String(despesa.valor)); setDescricao(despesa.descricao); setData(despesa.data); setCategoriaId(despesa.categoria_id); setObraId(despesa.obra_id);
    setFormaPgto(despesa.forma_pagamento || 'pix'); setTipoPgto(despesa.tipo_pagamento || 'avista'); setDataVencimento(despesa.data_vencimento || '');
  }, [despesa]);
  const valido = !!categoriaId && (categoriaId === despesa?.categoria_id || !!categoria) && (obraId === null || obraId === despesa?.obra_id || obras.some(o => o.id === obraId));
  return <Dialog open={open} onOpenChange={v => { if (!pending) onOpenChange(v); }}><DialogContent className="max-h-[90dvh] overflow-y-auto">
    <DialogHeader><DialogTitle className="font-display">Editar Despesa</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={e => {
      e.preventDefault(); if (!valido || pending || !despesa) return;
      onSubmit({ valor: parseFloat(valor), descricao, data, categoria_id: automatico ? despesa.categoria_id : categoriaId, obra_id: automatico ? despesa.obra_id : obraId,
        tipo: automatico || !categoria ? despesa.tipo : tipoLegadoCategoria(categoria.codigo), forma_pagamento: formaPgto || null, tipo_pagamento: tipoPgto, data_vencimento: tipoPgto === 'prazo' ? dataVencimento : null });
    }}>
      {automatico && <p className="rounded-md bg-muted p-3 text-sm">Lançamento automático — centro de custo e categoria não podem ser alterados.</p>}
      <CentroLancamentoSelect obraId={obraId} onChange={setObraId} obras={obras} disabled={automatico || pending} />
      <CategoriaFinanceiroSelect tipo="despesa" categorias={categorias} value={categoriaId} onChange={setCategoriaId} disabled={automatico || pending} preservarAtual={despesa?.categoria_id} />
      {isError && <p className="text-sm text-destructive" role="alert">Não foi possível carregar as categorias. <Button type="button" variant="link" onClick={() => refetch()}>Tentar novamente</Button></p>}
      <fieldset disabled={pending} className="space-y-4">
        <div><Label htmlFor="edit-desp-desc">Descrição</Label><Input id="edit-desp-desc" value={descricao} onChange={e => setDescricao(e.target.value)} required /></div>
        <div><Label htmlFor="edit-desp-valor">Valor (R$)</Label><Input id="edit-desp-valor" type="number" step="0.01" min="0.01" value={valor} onChange={e => setValor(e.target.value)} required /></div>
        <div><Label htmlFor="edit-desp-data">Data da Compra</Label><Input id="edit-desp-data" type="date" value={data} onChange={e => setData(e.target.value)} required /></div>
        <div><Label>Tipo de Pagamento</Label><Select value={tipoPgto} onValueChange={setTipoPgto}><SelectTrigger aria-label="Tipo de Pagamento"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="avista">À Vista</SelectItem><SelectItem value="prazo">A Prazo</SelectItem></SelectContent></Select></div>
        {tipoPgto === 'prazo' && <div><Label htmlFor="edit-desp-venc">Data de Vencimento</Label><Input id="edit-desp-venc" type="date" value={dataVencimento} onChange={e => setDataVencimento(e.target.value)} required /></div>}
        <FormaPagamentoSelect value={formaPgto || 'pix'} onChange={setFormaPgto} />
      </fieldset><Button type="submit" disabled={!valido || pending} className="w-full bg-accent text-accent-foreground hover:bg-accent/90">{pending ? 'Salvando…' : 'Salvar Alterações'}</Button>
    </form>
  </DialogContent></Dialog>;
}
