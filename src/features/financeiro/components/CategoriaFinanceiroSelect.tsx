import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectLabel, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { gruposCategoria, type CategoriaFinanceira } from '../lancamento';
export default function CategoriaFinanceiroSelect({ tipo, categorias, value, onChange, disabled, preservarAtual }: {
  tipo: 'receita' | 'despesa'; categorias: CategoriaFinanceira[]; value: string; onChange: (id: string) => void; disabled?: boolean; preservarAtual?: string;
}) {
  const lista = categorias.filter(c => c.tipo === tipo);
  const itens = (grupo?: string) => lista.filter(c => !grupo || c.grupo === grupo).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>);
  return <div className="space-y-2"><Label>Categoria *</Label><Select value={value} onValueChange={onChange} disabled={disabled}>
    <SelectTrigger aria-label="Categoria"><SelectValue placeholder="Selecione a categoria" /></SelectTrigger><SelectContent>
      {preservarAtual === value && value && !lista.some(c => c.id === value) && <SelectItem value={value}>Categoria atual (inativa)</SelectItem>}
      {tipo === 'receita' ? itens() : Object.entries(gruposCategoria).map(([grupo, label]) => <SelectGroup key={grupo}><SelectLabel>{label}</SelectLabel>{itens(grupo)}</SelectGroup>)}
    </SelectContent></Select></div>;
}
