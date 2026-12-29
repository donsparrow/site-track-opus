import { nomeCentro } from '../filtros';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pencil, Plus, Trash2, Upload, MoreHorizontal, Undo2 } from 'lucide-react';
import type { AnexoPreviewTarget } from '@/components/AnexoPreviewDialog';
import AnexosInline from './AnexosInline';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { fmt, fmtData, tipoLabels, statusDespesa } from '../utils';
import type { DespesaComObra, FinanceiroAnexo } from '../types';

interface Props {
  despesas: DespesaComObra[];
  anexos: FinanceiroAnexo[];
  canEdit: boolean;
  canCreate?: boolean;
  isAdmin: boolean;
  onPagarDespesa: (d: DespesaComObra) => void;
  onDesfazerPagamento: (d: DespesaComObra) => void;
  onNovaDespesa: () => void;
  onEditarDespesa: (d: DespesaComObra) => void;
  onExcluirDespesa: (id: string) => void;
  onAnexar: (registroId: string) => void;
  onPreviewAnexo: (target: AnexoPreviewTarget) => void;
}

export default function TabelaDespesas({
  despesas, anexos, canEdit, canCreate = canEdit, isAdmin, onNovaDespesa, onEditarDespesa, onExcluirDespesa, onAnexar, onPreviewAnexo, onPagarDespesa, onDesfazerPagamento,
}: Props) {
  const renderActions = (d: DespesaComObra) => (
    <div className="flex items-center gap-1 flex-wrap">
                        {d.status === 'pendente' && <Button size="sm" variant="outline" className="h-7" onClick={() => onPagarDespesa(d)}>Pagar</Button>}
                        {d.status === 'pago' && <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Ações de pagamento: ${d.descricao}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => onDesfazerPagamento(d)}><Undo2 className="h-4 w-4 mr-2" />Desfazer pagamento</DropdownMenuItem></DropdownMenuContent>
                        </DropdownMenu>}
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEditarDespesa(d)} title="Editar">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        {isAdmin && (
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => onExcluirDespesa(d.id)} title="Excluir">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
  );

  const renderStatus = (d: DespesaComObra) => {
    const status = statusDespesa(d);
    const labels = { paga: 'Paga', vencida: 'Vencida', vence_hoje: 'Vence hoje', pendente: 'Pendente', sem_vencimento: 'Pendente · sem vencimento' };
    const cor = status === 'paga' ? 'border-success/30 bg-success/10 text-success'
      : status === 'vencida' ? 'border-destructive/30 bg-destructive/10 text-destructive'
      : status === 'vence_hoje' ? 'border-warning/30 bg-warning/10 text-warning' : '';
    return <div><Badge variant="outline" className={cor}>{labels[status]}</Badge>
      {status === 'paga' && <p className="text-xs text-muted-foreground mt-1">{fmtData(d.data_pagamento)}</p>}</div>;
  };

  const renderAttachments = (d: DespesaComObra) => (
    <div className="flex items-center gap-1">
                      <AnexosInline anexos={anexos} registroId={d.id} tipoRegistro="despesa" onPreview={onPreviewAnexo} />
                      {canEdit && (
                        <Button size="icon" variant="ghost" className="h-6 w-6 ml-1" onClick={() => onAnexar(d.id)} title="Anexar arquivo">
                          <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      )}
                    </div>
  );

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-display font-semibold">Despesas</h2>
        {canCreate && (
          <Button onClick={onNovaDespesa} size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90">
            <Plus className="h-4 w-4 mr-1" /> Nova Despesa
          </Button>
        )}
      </div>
      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
<Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descrição</TableHead>
                <TableHead>Obra</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Pgto</TableHead>
                <TableHead>Forma</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Anexos</TableHead>
                {canEdit && <TableHead>Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {despesas.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.descricao}</TableCell>
                  <TableCell>{nomeCentro(d.obra_id, d.obras?.nome)}</TableCell>
                  <TableCell><Badge variant="secondary">{tipoLabels[d.tipo] || d.tipo}</Badge></TableCell>
                  <TableCell className="data-tech text-destructive font-medium">{fmt(Number(d.valor))}</TableCell>
                  <TableCell className="data-tech">{fmtData(d.data)}</TableCell>
                  <TableCell className="data-tech">{fmtData(d.data_vencimento)}</TableCell>
                  <TableCell>
                    <Badge variant={d.tipo_pagamento === 'prazo' ? 'outline' : 'secondary'}>
                      {d.tipo_pagamento === 'prazo' ? 'A Prazo' : 'À Vista'}
                    </Badge>
                  </TableCell>
                  <TableCell className="capitalize">{d.forma_pagamento || '—'}</TableCell>
                  <TableCell>{renderStatus(d)}</TableCell>
                  <TableCell>
                    {renderAttachments(d)}
                  </TableCell>
                  {canEdit && (
                    <TableCell>
                      {renderActions(d)}
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {despesas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={canEdit ? 11 : 10} className="text-center py-8 text-muted-foreground">
                    Nenhuma despesa cadastrada
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
</div>
<div className="md:hidden space-y-3 p-3">
 {despesas.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma despesa cadastrada</p>}
 {despesas.map((d) => (
 <Card key={d.id}><CardContent className="p-4 space-y-3">
 <h3 className="font-semibold break-words">{d.descricao}</h3>
 <div className="space-y-1 text-sm break-words"><p>Obra: {nomeCentro(d.obra_id, d.obras?.nome)}</p><p className="text-destructive font-medium">Valor: {fmt(Number(d.valor))}</p><p>Vencimento: {fmtData(d.data_vencimento)}</p></div>
 {renderStatus(d)}{renderAttachments(d)}{canEdit && renderActions(d)}
 </CardContent></Card>
 ))}
 </div>
        </CardContent>
      </Card>
    </>
  );
}
