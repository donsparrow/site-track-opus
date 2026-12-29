import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ObraOption } from '../types';
export default function CentroLancamentoSelect({ obraId, onChange, obras, disabled }: { obraId: string | null; onChange: (id: string | null) => void; obras: ObraOption[]; disabled?: boolean }) {
  return <div className="space-y-3"><Label>Centro de custo *</Label><div className="grid grid-cols-2 gap-2" role="group" aria-label="Centro do lançamento">
    <Button type="button" variant={obraId !== null ? 'default' : 'outline'} disabled={disabled} aria-pressed={obraId !== null} className="h-auto min-h-10 whitespace-normal" onClick={() => onChange('')}>Vinculado a uma obra</Button>
    <Button type="button" variant={obraId === null ? 'default' : 'outline'} disabled={disabled} aria-pressed={obraId === null} className="h-auto min-h-10 whitespace-normal" onClick={() => onChange(null)}>Empresa (avulso)</Button>
  </div>{obraId !== null && <Select value={obraId} onValueChange={onChange} disabled={disabled}><SelectTrigger aria-label="Obra"><SelectValue placeholder="Selecione a obra" /></SelectTrigger><SelectContent>
    {obraId && !obras.some(o => o.id === obraId) && <SelectItem value={obraId}>Obra atual</SelectItem>}
    {obras.map(o => <SelectItem key={o.id} value={o.id}>{o.nome}</SelectItem>)}
  </SelectContent></Select>}</div>;
}
