import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { hojeLocal } from '@/lib/dataLocal';
import FormaPagamentoSelect from './FormaPagamentoSelect';
import PagarDespesaDialog from './PagarDespesaDialog';
export default function BaixaContasDialog({ tipo, quantidade, pending, onClose, onConfirm }: { tipo: 'receita' | 'despesa'; quantidade: number; pending: boolean; onClose: () => void; onConfirm: (data: string, forma: string) => Promise<void> }) {
  const [data, setData] = useState(hojeLocal); const [forma, setForma] = useState('pix'); const enviando = useRef(false);
  const confirmar = async (d: string, f: string) => { if (pending || enviando.current) return; enviando.current = true; try { await onConfirm(d, f); } catch { /* mutação mantém o diálogo e avisa */ } finally { enviando.current = false; } };
  if (tipo === 'despesa') return <PagarDespesaDialog descricao={`${quantidade} despesas selecionadas — mesma data e forma para todas.`} pending={pending} onClose={onClose} onConfirm={confirmar} />;
  return <Dialog open onOpenChange={o => { if (!o && !pending) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Receber selecionadas</DialogTitle><DialogDescription>{quantidade} parcelas — mesma data e forma para todas.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={e => { e.preventDefault(); if (data && data <= hojeLocal()) void confirmar(data, forma); }}><Label htmlFor="baixa-data">Data do recebimento</Label><Input id="baixa-data" type="date" required max={hojeLocal()} value={data} disabled={pending} onChange={e => setData(e.target.value)} /><FormaPagamentoSelect value={forma} onChange={setForma} />{data > hojeLocal() && <p role="alert" className="text-destructive text-sm">A data do recebimento não pode ser futura.</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancelar</Button><Button disabled={pending || !data || data > hojeLocal()}>{pending ? 'Salvando…' : 'Confirmar recebimentos'}</Button></div></form></DialogContent></Dialog>;
}
