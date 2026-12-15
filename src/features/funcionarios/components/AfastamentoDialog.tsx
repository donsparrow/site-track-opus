import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Funcionario, ObraOption } from '../types';
import { toISODate } from '../utils';

const AVULSA = '__avulsa__';

interface Props {
  modo: 'afastar' | 'reativar';
  /** null = fechado */
  funcionario: Funcionario | null;
  obras: ObraOption[];
  onClose: () => void;
  onAfastar: (data: string) => void;
  onReativar: (obraId: string | null, obraTexto: string | null) => void;
}

export default function AfastamentoDialog({ modo, funcionario, obras, onClose, onAfastar, onReativar }: Props) {
  const [data, setData] = useState('');
  const [obraSel, setObraSel] = useState<string>(AVULSA);
  const [obraTexto, setObraTexto] = useState('');

  useEffect(() => {
    if (!funcionario) return;
    setData(toISODate(new Date()));
    setObraSel(AVULSA);
    setObraTexto('');
  }, [funcionario]);

  return (
    <Dialog open={!!funcionario} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{modo === 'afastar' ? 'Afastar funcionário' : 'Reativar funcionário'}</DialogTitle>
        </DialogHeader>

        {modo === 'afastar' ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              O cadastro e o histórico serão mantidos. O funcionário será desvinculado da obra atual e deixará de
              gerar diárias a partir da data informada.
            </p>
            <div className="space-y-2">
              <Label htmlFor="afastado-desde">Afastado a partir de</Label>
              <Input id="afastado-desde" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Label>Retorna para qual obra?</Label>
            <Select value={obraSel} onValueChange={setObraSel}>
              <SelectTrigger aria-label="Retorna para qual obra?"><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {obras.map((o) => (
                  <SelectItem key={o.id} value={o.id}>{o.nome}</SelectItem>
                ))}
                <SelectItem value={AVULSA}>Obra avulsa</SelectItem>
              </SelectContent>
            </Select>
            {obraSel === AVULSA && (
              <Input
                value={obraTexto}
                onChange={(e) => setObraTexto(e.target.value)}
                placeholder="Descreva a obra avulsa"
              />
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          {modo === 'afastar' ? (
            <Button onClick={() => onAfastar(data)} disabled={!data}>Confirmar afastamento</Button>
          ) : (
            <Button onClick={() => onReativar(obraSel === AVULSA ? null : obraSel, obraSel === AVULSA ? obraTexto : null)}>
              Reativar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
