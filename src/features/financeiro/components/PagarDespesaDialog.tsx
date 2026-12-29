import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { hojeLocal } from '@/lib/dataLocal';
import { formasPagamentoDespesa } from '../utils';

export default function PagarDespesaDialog({ descricao, pending, onClose, onConfirm }: {
  descricao: string; pending: boolean; onClose: () => void; onConfirm: (data: string, forma: string) => void;
}) {
  const [data, setData] = useState(hojeLocal);
  const [forma, setForma] = useState('pix');
  const labels = { pix: 'PIX', boleto: 'Boleto', transferencia: 'Transferência', dinheiro: 'Dinheiro' };
  return <Dialog open onOpenChange={open => { if (!open && !pending) onClose(); }}>
    <DialogContent className="sm:max-w-sm">
      <DialogHeader><DialogTitle>Pagar despesa</DialogTitle><DialogDescription>{descricao}</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (data && !pending) onConfirm(data, forma); }}>
        <div><Label htmlFor="despesa-data-pagamento">Data do pagamento</Label>
          <Input id="despesa-data-pagamento" type="date" required value={data} disabled={pending} onChange={e => setData(e.target.value)} /></div>
        <div><Label htmlFor="despesa-forma">Forma</Label>
          <Select value={forma} onValueChange={setForma} disabled={pending}>
            <SelectTrigger id="despesa-forma"><SelectValue /></SelectTrigger>
            <SelectContent>{formasPagamentoDespesa.map(f => <SelectItem key={f} value={f}>{labels[f]}</SelectItem>)}</SelectContent>
          </Select></div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={!data || pending}>{pending ? 'Salvando…' : 'Confirmar pagamento'}</Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}
