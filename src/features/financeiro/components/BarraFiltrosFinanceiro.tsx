import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PERIODOS, periodoFinanceiro, type FiltrosFinanceiros, type PeriodoFinanceiro } from '../filtros';
import type { ObraOption } from '../types';

export default function BarraFiltrosFinanceiro({ filtros, obras, onChange }: {
  filtros: FiltrosFinanceiros; obras: ObraOption[]; onChange: (filtros: FiltrosFinanceiros) => void;
}) {
  return <Card className="mb-6"><CardContent className="p-4">
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="financeiro-periodo">Período</Label>
        <Select value={filtros.periodo} onValueChange={(value: PeriodoFinanceiro) => onChange({ ...filtros, periodo: value, ...periodoFinanceiro(value, undefined, filtros.inicio, filtros.fim) })}>
          <SelectTrigger id="financeiro-periodo" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{PERIODOS.map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-2"><Label htmlFor="financeiro-centro">Centro de custo</Label>
        <Select value={filtros.centro} onValueChange={centro => onChange({ ...filtros, centro })}>
          <SelectTrigger id="financeiro-centro" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="todos">Todos os centros de custo</SelectItem><SelectItem value="administrativo">J&A Administrativo (avulsos)</SelectItem>
            {obras.map(o => <SelectItem key={o.id} value={o.id}>{o.nome}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
    {filtros.periodo === 'personalizado' && <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="financeiro-inicio">Data início</Label><Input id="financeiro-inicio" type="date" value={filtros.inicio} onChange={e => onChange({ ...filtros, inicio: e.target.value })} /></div>
      <div className="space-y-2"><Label htmlFor="financeiro-fim">Data fim</Label><Input id="financeiro-fim" type="date" value={filtros.fim} onChange={e => onChange({ ...filtros, fim: e.target.value })} /></div>
    </div>}
  </CardContent></Card>;
}