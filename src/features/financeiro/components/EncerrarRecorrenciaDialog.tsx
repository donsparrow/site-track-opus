import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { hojeLocal } from '@/lib/dataLocal';
export default function EncerrarRecorrenciaDialog({ pending, onClose, onConfirm }: { pending: boolean; onClose: () => void; onConfirm: (data: string) => Promise<void> }) {
  const [data, setData] = useState(hojeLocal); const enviando = useRef(false);
  return <Dialog open onOpenChange={o => { if (!o && !pending) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Encerrar recorrência</DialogTitle><DialogDescription>As parcelas pendentes deste grupo a partir desta data serão apagadas. As pagas continuam.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={async e => { e.preventDefault(); if (!data || pending || enviando.current) return; enviando.current = true; try { await onConfirm(data); } catch { /* mantém para tentar novamente */ } finally { enviando.current = false; } }}><Label htmlFor="encerrar-data">A partir de</Label><Input id="encerrar-data" type="date" required value={data} disabled={pending} onChange={e => setData(e.target.value)} /><div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancelar</Button><Button variant="destructive" disabled={pending || !data}>{pending ? 'Salvando…' : 'Confirmar encerramento'}</Button></div></form></DialogContent></Dialog>;
}
