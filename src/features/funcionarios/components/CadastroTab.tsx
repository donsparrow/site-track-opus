import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { formatarDataBR } from '@/lib/dataLocal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2, UserMinus, UserCheck } from 'lucide-react';
import { DIAS_SEMANA, type Funcionario, type FuncionarioFormValues, type ObraOption } from '../types';
import FuncionarioFormDialog from './FuncionarioFormDialog';
import AfastamentoDialog from './AfastamentoDialog';

type Situacao = 'ativos' | 'afastados' | 'todos';
const VAZIO: Record<Situacao, string> = {
  ativos: 'Nenhum funcionário ativo.',
  afastados: 'Nenhum funcionário afastado.',
  todos: 'Nenhum funcionário cadastrado.',
};

interface Props {
  funcionarios: Funcionario[];
  obras: ObraOption[];
  isLoading: boolean;
  canEdit: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
  saving: boolean;
  onSave: (editId: string | null, values: FuncionarioFormValues) => void;
  onAfastar: (id: string, data: string) => void;
  onReativar: (id: string, obraId: string | null, obraTexto: string | null) => void;
  onDelete: (id: string) => void;
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function CadastroTab({
  funcionarios, obras, isLoading, canEdit, canCreate = canEdit, canDelete = canEdit, saving, onSave, onAfastar, onReativar, onDelete,
}: Props) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Funcionario | null>(null);
  const [afastamento, setAfastamento] = useState<{ modo: 'afastar' | 'reativar'; funcionario: Funcionario } | null>(null);
  const [params, setParams] = useSearchParams();
  const bruto = params.get('situacao');
  const situacao: Situacao = bruto === 'afastados' || bruto === 'todos' ? bruto : 'ativos';
  const mudarSituacao = (v: string) => {
    if (!v) return;
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (v === 'ativos') p.delete('situacao'); else p.set('situacao', v);
      return p;
    }, { replace: true });
  };
  const visiveis = funcionarios.filter((f) =>
    situacao === 'todos' ? true : situacao === 'ativos' ? f.ativo : !f.ativo);

  const nomeObra = (f: Funcionario) =>
    !f.ativo ? '—' : f.obra_atual_id ? obras.find((o) => o.id === f.obra_atual_id)?.nome ?? '—' : f.obra_atual_texto || '—';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup type="single" size="sm" variant="outline" value={situacao} onValueChange={mudarSituacao} aria-label="Situação">
          <ToggleGroupItem value="ativos">Ativos</ToggleGroupItem>
          <ToggleGroupItem value="afastados">Afastados</ToggleGroupItem>
          <ToggleGroupItem value="todos">Todos</ToggleGroupItem>
        </ToggleGroup>
        {canCreate && (
          <Button onClick={() => { setEdit(null); setOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" /> Novo funcionário
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : visiveis.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground">{VAZIO[situacao]}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Função</TableHead>
                  <TableHead>Diária</TableHead>
                  <TableHead>Dias padrão</TableHead>
                  <TableHead>Obra atual</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-medium">{f.nome}</TableCell>
                    <TableCell>{f.funcao || '—'}</TableCell>
                    <TableCell>{brl(Number(f.valor_diaria))}</TableCell>
                    <TableCell className="text-xs">
                      {(f.dias_padrao || []).map((d) => DIAS_SEMANA[d]?.label).filter(Boolean).join(', ') || '—'}
                    </TableCell>
                    <TableCell>{nomeObra(f)}</TableCell>
                    <TableCell>
                      <Badge variant={f.ativo ? 'default' : 'secondary'} className="whitespace-nowrap">
                        {f.ativo ? 'Ativo' : f.inativo_desde ? `Afastado desde ${formatarDataBR(f.inativo_desde)}` : 'Afastado'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {(canEdit || canDelete) && (
                        <>
                          {canEdit && <><Button
                            variant="outline"
                            size="sm"
                            className={`h-8 gap-1.5 mr-1 ${f.ativo
                              ? 'border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800'
                              : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'}`}
                            onClick={() => setAfastamento({ modo: f.ativo ? 'afastar' : 'reativar', funcionario: f })}
                          >
                            {f.ativo ? <UserMinus className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                            {f.ativo ? 'Afastar' : 'Reativar'}
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => { setEdit(f); setOpen(true); }}>
                            <Pencil className="h-4 w-4" />
                          </Button></>}
                          {canDelete && <Button variant="ghost" size="icon" onClick={() => onDelete(f.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>}
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <FuncionarioFormDialog
        open={open}
        onOpenChange={setOpen}
        funcionario={edit}
        obras={obras}
        saving={saving}
        onSave={(values) => { onSave(edit?.id ?? null, values); setOpen(false); }}
      />

      <AfastamentoDialog
        modo={afastamento?.modo ?? 'afastar'}
        funcionario={afastamento?.funcionario ?? null}
        obras={obras}
        onClose={() => setAfastamento(null)}
        onAfastar={(data) => { if (afastamento) onAfastar(afastamento.funcionario.id, data); setAfastamento(null); }}
        onReativar={(obraId, obraTexto) => {
          if (afastamento) onReativar(afastamento.funcionario.id, obraId, obraTexto);
          setAfastamento(null);
        }}
      />
    </div>
  );
}
