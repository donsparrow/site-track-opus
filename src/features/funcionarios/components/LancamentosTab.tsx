import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Trash2, Plus, Link2, Lock } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { TIPOS_LANCAMENTO, type Funcionario, type Lancamento } from '../types';
import { parseISODate, toISODate } from '../utils';
import { useAdiantamentosEmAberto, type LancamentoFormValues } from '../hooks/useLancamentos';
import AdiantamentosPanel, { PARCELA_FECHAMENTO, PARCELA_TOOLTIP } from './AdiantamentosPanel';

const TODOS = '__todos__';
const SEM_VINCULO = '__sem_vinculo__';
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

interface Props {
  funcionarios: Funcionario[];
  lancamentos: Lancamento[];
  isLoading: boolean;
  canEdit: boolean;
  canDelete?: boolean;
  saving: boolean;
  filtroFuncionario: string | null;
  inicio: string;
  fim: string;
  onChangeFiltro: (funcionarioId: string | null) => void;
  onChangePeriodo: (inicio: string, fim: string) => void;
  onSave: (values: LancamentoFormValues) => void;
  onDelete: (id: string) => void;
}

export default function LancamentosTab({
  funcionarios, lancamentos, isLoading, canEdit, canDelete = canEdit, saving,
  filtroFuncionario, inicio, fim, onChangeFiltro, onChangePeriodo, onSave, onDelete,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const [funcionarioId, setFuncionarioId] = useState('');
  const [data, setData] = useState(toISODate(new Date()));
  const [tipo, setTipo] = useState('vale');
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [origemId, setOrigemId] = useState<string>(SEM_VINCULO);
  const [excluirId, setExcluirId] = useState<string | null>(null);

  const { adiantamentos: emAberto } = useAdiantamentosEmAberto(funcionarioId || null);
  const { adiantamentos: painel, isLoading: loadingPainel } = useAdiantamentosEmAberto(
    filtroFuncionario,
    true,
  );

  const origemSelecionada = emAberto.find((a) => a.id === origemId);
  const excedeSaldo =
    !!origemSelecionada && Number(valor) > origemSelecionada.saldo + 0.009;
  const origemPorId = new Map(painel.map((a) => [a.id, a]));

  const nome = (id: string) => funcionarios.find((f) => f.id === id)?.nome ?? '—';
  const total = lancamentos.reduce((acc, l) => {
    const sinal = TIPOS_LANCAMENTO.find((t) => t.valor === l.tipo)?.sinal ?? -1;
    return acc + sinal * Number(l.valor);
  }, 0);

  const submit = () => {
    if (!funcionarioId || !valor) return;
    onSave({
      funcionario_id: funcionarioId,
      data,
      tipo,
      valor: Number(valor),
      descricao,
      lancamento_origem_id:
        tipo === 'desconto' && origemId !== SEM_VINCULO ? origemId : null,
    });
    setValor(''); setDescricao(''); setOrigemId(SEM_VINCULO); setAberto(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Funcionário</Label>
          <Select
            value={filtroFuncionario ?? TODOS}
            onValueChange={(v) => onChangeFiltro(v === TODOS ? null : v)}
          >
            <SelectTrigger className="w-full sm:w-[220px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos</SelectItem>
              {funcionarios.filter((f) => f.ativo).map((f) => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}
              {funcionarios.some((f) => !f.ativo) && (
                <SelectGroup>
                  <SelectLabel>Afastados</SelectLabel>
                  {funcionarios.filter((f) => !f.ativo).map((f) => (
                    <SelectItem key={f.id} value={f.id} className="text-amber-700">{f.nome}</SelectItem>
                  ))}
                </SelectGroup>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">De</Label>
          <Input type="date" className="w-full sm:w-[160px]" value={inicio} onChange={(e) => onChangePeriodo(e.target.value, fim)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Até</Label>
          <Input type="date" className="w-full sm:w-[160px]" value={fim} onChange={(e) => onChangePeriodo(inicio, e.target.value)} />
        </div>
        {canEdit && (
          <Button className="ml-auto" onClick={() => setAberto((v) => !v)}>
            <Plus className="h-4 w-4 mr-2" /> Novo lançamento
          </Button>
        )}
      </div>

      {aberto && canEdit && (
        <Card>
          <CardContent className="p-4 grid gap-3 md:grid-cols-5">
            <div className="space-y-1">
              <Label className="text-xs">Funcionário</Label>
              <Select value={funcionarioId} onValueChange={setFuncionarioId}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {funcionarios.filter((f) => f.ativo).map((f) => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}
                  {funcionarios.some((f) => !f.ativo) && (
                    <SelectGroup>
                      <SelectLabel>Afastados</SelectLabel>
                      {funcionarios.filter((f) => !f.ativo).map((f) => (
                        <SelectItem key={f.id} value={f.id} className="text-amber-700">{f.nome}</SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                </SelectContent>
              </Select>
              {funcionarios.find((f) => f.id === funcionarioId)?.ativo === false && (
                <p className="text-xs text-amber-700 mt-1">Funcionário afastado — confira antes de lançar.</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Data</Label>
              <Input type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tipo</Label>
              <Select value={tipo} onValueChange={setTipo}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIPOS_LANCAMENTO.map((t) => <SelectItem key={t.valor} value={t.valor}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Valor (R$)</Label>
              <Input type="number" min="0" step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Descrição</Label>
              <Input value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Opcional" />
            </div>
            {tipo === 'desconto' && emAberto.length > 0 && (
              <div className="space-y-1 md:col-span-3">
                <Label className="text-xs">Abater de qual adiantamento? (opcional)</Label>
                <Select value={origemId} onValueChange={setOrigemId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_VINCULO}>Nenhum</SelectItem>
                    {emAberto.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {`Adiantamento de ${brl(a.valor)} em ${parseISODate(a.data).toLocaleDateString('pt-BR')} — saldo ${brl(a.saldo)}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {excedeSaldo && (
                  <p className="text-xs text-destructive">
                    Atenção: o valor informado excede o saldo restante deste adiantamento.
                  </p>
                )}
              </div>
            )}
            <div className="md:col-span-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button onClick={submit} disabled={saving || !funcionarioId || !valor}>Salvar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <AdiantamentosPanel
        adiantamentos={painel}
        funcionarios={funcionarios}
        isLoading={loadingPainel}
        canEdit={canDelete}
        onDelete={onDelete}
      />

      <AlertDialog open={!!excluirId} onOpenChange={(o) => !o && setExcluirId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este lançamento? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (excluirId) onDelete(excluirId); setExcluirId(null); }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : lancamentos.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground">Nenhum lançamento no período.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Funcionário</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lancamentos.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{parseISODate(l.data).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell className={`font-medium ${funcionarios.find((f) => f.id === l.funcionario_id)?.ativo === false ? 'text-amber-700' : ''}`}>{nome(l.funcionario_id)}</TableCell>
                    <TableCell>
                      <Badge variant={l.tipo === 'bonus' ? 'default' : 'secondary'} className="capitalize">
                        {TIPOS_LANCAMENTO.find((t) => t.valor === l.tipo)?.label ?? l.tipo}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        {l.descricao || '—'}
                        {l.lancamento_origem_id && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Link2 className="h-3.5 w-3.5 text-primary" />
                              </TooltipTrigger>
                              <TooltipContent>
                                {(() => {
                                  const o = origemPorId.get(l.lancamento_origem_id as string);
                                  return o
                                    ? `Abatido do adiantamento de ${brl(o.valor)} de ${parseISODate(o.data).toLocaleDateString('pt-BR')}`
                                    : 'Vinculado a um adiantamento';
                                })()}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">{brl(Number(l.valor))}</TableCell>
                    <TableCell className="text-right">
                      {l.descricao === PARCELA_FECHAMENTO ? (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Lock className="h-3.5 w-3.5 text-muted-foreground inline-block mr-3" />
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">{PARCELA_TOOLTIP}</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      ) : canDelete && (
                        <Button variant="ghost" size="icon" onClick={() => setExcluirId(l.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {lancamentos.length > 0 && (
        <p className="text-sm text-muted-foreground text-right">
          Efeito líquido no período: <span className="font-semibold text-foreground">{brl(total)}</span>
        </p>
      )}
    </div>
  );
}
