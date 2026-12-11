import { useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { lerMoeda, mascararMoeda, moedaParaCampo } from '../moeda';
import { useSalvarFisicoFinanceiro, type FisicoFinanceiro } from '../hooks/useFisicoFinanceiro';

interface Props { obraId: string; dados: FisicoFinanceiro; open: boolean; onOpenChange: (open: boolean) => void }

const MAX_OBS = 1000;

function Formulario({ obraId, dados, onOpenChange }: Omit<Props, 'open'>) {
  const salvar = useSalvarFisicoFinanceiro(obraId);
  const [contrato, setContrato] = useState(moedaParaCampo(dados.valorContrato));
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(dados.aditivos.map((a) => [a.id, moedaParaCampo(dados.valoresAditivos[a.id])])));
  const [exibir, setExibir] = useState(dados.exibirCliente);
  const [obs, setObs] = useState(dados.observacaoTecnica ?? '');

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    salvar.mutate({
      valorContrato: lerMoeda(contrato),
      exibirCliente: exibir,
      observacaoTecnica: obs.trim() ? obs.trim() : null,
      aditivos: dados.aditivos.map((a) => ({ aditivo_id: a.id, valor: lerMoeda(valores[a.id] ?? '') })),
    }, {
      onSuccess: () => { toast.success('Comparativo atualizado'); onOpenChange(false); },
      onError: (err) => toast.error('Erro ao salvar: ' + (err instanceof Error ? err.message : 'desconhecido')),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="ff-contrato">Valor do contrato (R$)</Label>
        <Input id="ff-contrato" inputMode="numeric" placeholder="0,00" value={contrato} onChange={(e) => setContrato(mascararMoeda(e.target.value))} />
      </div>

      {dados.aditivos.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Valor dos aditivos (R$)</p>
          <div className="space-y-2">
            {dados.aditivos.map((a) => (
              <div key={a.id} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-3">
                <Label htmlFor={`ff-ad-${a.id}`} className="min-w-0 break-words font-normal text-muted-foreground">{a.descricao}</Label>
                <Input id={`ff-ad-${a.id}`} inputMode="numeric" placeholder="0,00" value={valores[a.id] ?? ''}
                  onChange={(e) => setValores((v) => ({ ...v, [a.id]: mascararMoeda(e.target.value) }))} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-md border p-3">
        <Label htmlFor="ff-exibir" className="font-normal">Mostrar executado × pago ao cliente</Label>
        <Switch id="ff-exibir" checked={exibir} onCheckedChange={setExibir} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ff-obs">Observação técnica</Label>
        <Textarea id="ff-obs" rows={4} maxLength={MAX_OBS} value={obs} onChange={(e) => setObs(e.target.value.slice(0, MAX_OBS))} />
        <p className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span>Visível ao cliente quando o comparativo estiver liberado</span>
          <span className="shrink-0">{obs.length}/{MAX_OBS}</span>
        </p>
      </div>

      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
        <Button type="submit" disabled={salvar.isPending}>{salvar.isPending ? 'Salvando…' : 'Salvar'}</Button>
      </DialogFooter>
    </form>
  );
}

/** Configuração do comparativo (só diretor/admin geral). O formulário é remontado a cada abertura. */
export default function ConfigurarFisicoFinanceiroDialog({ obraId, dados, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Configurar executado × pago</DialogTitle>
          <DialogDescription>Informe os valores do contrato e dos aditivos desta obra.</DialogDescription>
        </DialogHeader>
        {open && <Formulario obraId={obraId} dados={dados} onOpenChange={onOpenChange} />}
      </DialogContent>
    </Dialog>
  );
}
