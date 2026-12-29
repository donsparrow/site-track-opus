import { nomeCentro } from '../filtros';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Check, ChevronDown, ChevronRight, Pencil, Trash2, Upload } from 'lucide-react';
import type { AnexoPreviewTarget } from '@/components/AnexoPreviewDialog';
import AnexosInline from './AnexosInline';
import { fmt, fmtData, saldoReceita, statusParcela } from '../utils';
import { formaPagamentoContrato } from '../edicaoParcela';
import { TOLERANCIA } from '../parcelasCalc';
import { useParcelas } from '../hooks/useParcelas';
import type { FinanceiroAnexo, Parcela, ReceitaComObra } from '../types';

interface Props {
  receitas: ReceitaComObra[];
  anexos: FinanceiroAnexo[];
  canEdit: boolean;
  canCreate?: boolean;
  isAdmin: boolean;
  expandedReceita: string | null;
  /** Parcela a rolar até ela e destacar por alguns segundos (link do Dashboard). */
  destaqueParcelaId?: string | null;
  onToggleReceita: (id: string) => void;
  onEditarReceita: (r: ReceitaComObra) => void;
  onExcluirReceita: (id: string) => void;
  onEditarParcela: (p: Parcela) => void;
  onExcluirParcela: (p: Parcela) => void;
  onReceberParcela: (p: Parcela) => void;
  onReduzirTotal: (r: ReceitaComObra) => void;
  onCriarParcelaSaldo: (receitaId: string) => void;
  onAnexar: (registroId: string) => void;
  onPreviewAnexo: (target: AnexoPreviewTarget) => void;
}

export default function TabelaReceitas({
  receitas, anexos, canEdit, canCreate = canEdit, isAdmin, expandedReceita, destaqueParcelaId, onToggleReceita,
  onEditarReceita, onExcluirReceita, onEditarParcela, onExcluirParcela, onReceberParcela,
  onReduzirTotal, onCriarParcelaSaldo, onAnexar, onPreviewAnexo,
}: Props) {
  const { parcelas } = useParcelas(expandedReceita);

  const [parcelaEmDestaque, setParcelaEmDestaque] = useState<string | null>(null);
  const destaqueFeito = useRef<string | null>(null);
  const parcelaCarregada = !!destaqueParcelaId && parcelas.some((p) => p.id === destaqueParcelaId);

  const timerDestaque = useRef<number | null>(null);

  useEffect(() => {
    if (!destaqueParcelaId || !parcelaCarregada || destaqueFeito.current === destaqueParcelaId) return;
    destaqueFeito.current = destaqueParcelaId;
    // A tabela (desktop) e os cards (mobile) existem ao mesmo tempo; rola até o que está visível.
    const linhas = Array.from(document.querySelectorAll<HTMLElement>(`[data-parcela-id="${destaqueParcelaId}"]`));
    const linha = linhas.find((el) => el.offsetParent !== null) ?? linhas[0];
    linha?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setParcelaEmDestaque(destaqueParcelaId);
    // O timer não é cancelado no cleanup deste efeito: se o efeito rodar de novo, ele sai cedo
    // (destaqueFeito) e o destaque ficaria preso. Só é cancelado ao desmontar.
    if (timerDestaque.current !== null) window.clearTimeout(timerDestaque.current);
    timerDestaque.current = window.setTimeout(() => {
      timerDestaque.current = null;
      setParcelaEmDestaque(null);
    }, 3000);
  }, [destaqueParcelaId, parcelaCarregada]);

  useEffect(() => () => {
    if (timerDestaque.current !== null) window.clearTimeout(timerDestaque.current);
  }, []);

  const classeDestaque = (id: string) =>
    parcelaEmDestaque === id ? 'ring-2 ring-inset ring-primary bg-primary/10' : '';

  const renderSaldoBadge = (r: ReceitaComObra) => {
    const saldo = saldoReceita(r);
    if (saldo <= TOLERANCIA) return null;
    return (
      <Badge variant="outline" className="border-warning text-warning whitespace-nowrap">
        Saldo não parcelado: {fmt(saldo)}
      </Badge>
    );
  };

  const renderSaldoAviso = (r: ReceitaComObra) => {
    const saldo = saldoReceita(r);
    if (saldo <= TOLERANCIA) return null;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 mb-3 text-sm">
        <span>Esta receita tem {fmt(saldo)} sem parcela.</span>
        <div className="flex flex-wrap gap-2">
          {canCreate && <Button size="sm" variant="outline" onClick={() => onCriarParcelaSaldo(r.id)}>Criar parcela com o saldo</Button>}
          {canEdit && <Button size="sm" variant="outline" onClick={() => onReduzirTotal(r)}>Reduzir o total para {fmt((r.parcelas ?? []).reduce((s, p) => s + Number(p.valor), 0))}</Button>}
        </div>
      </div>
    );
  };

  const renderActions = (r: ReceitaComObra) => (
    <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7"
                            onClick={(e) => { e.stopPropagation(); onEditarReceita(r); }} title="Editar">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {isAdmin && (
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={(e) => { e.stopPropagation(); onExcluirReceita(r.id); }} title="Excluir">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
  );

  const renderAttachments = (r: ReceitaComObra) => (
    <div className="flex items-center gap-1">
                        <AnexosInline anexos={anexos} registroId={r.id} tipoRegistro="receita" onPreview={onPreviewAnexo} />
                        {canEdit && (
                          <Button size="icon" variant="ghost" className="h-6 w-6 ml-1"
                            onClick={(e) => { e.stopPropagation(); onAnexar(r.id); }} title="Anexar arquivo">
                            <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        )}
                      </div>
  );

  const renderParcelaActions = (p: Parcela) => {
    const st = statusParcela(p);
    return (
    <div className="flex items-center gap-1">
                                        {st !== 'recebido' && (
                                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onReceberParcela(p)}>
                                            <Check className="h-3 w-3 mr-1" /> Receber
                                          </Button>
                                        )}
                                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEditarParcela(p)} title="Editar">
                                          <Pencil className="h-3.5 w-3.5" />
                                        </Button>
                                        {isAdmin && (
                                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
                                            onClick={() => onExcluirParcela(p)} title="Excluir">
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </Button>
                                        )}
                                      </div>
    );
  };

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-display font-semibold">Receitas</h2>
      </div>
      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
<Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Obra</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Forma Pgto</TableHead>
                <TableHead>Parcelas</TableHead>
                <TableHead>Anexos</TableHead>
                {canEdit && <TableHead>Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {receitas.map((r) => (
                <Fragment key={r.id}>
                  <TableRow className="cursor-pointer" onClick={() => onToggleReceita(r.id)}>
                    <TableCell>
                      {expandedReceita === r.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex flex-wrap items-center gap-2">{r.descricao}{renderSaldoBadge(r)}</div>
                    </TableCell>
                    <TableCell>{nomeCentro(r.obra_id, r.obras?.nome)}{r.obra_id === null && r.cliente_nome && <p className="text-xs text-muted-foreground">{r.cliente_nome}</p>}</TableCell>
                    <TableCell className="data-tech text-success font-medium">{fmt(Number(r.valor_total))}</TableCell>
                    <TableCell className="first-letter:uppercase">{formaPagamentoContrato(r.forma_pagamento)}</TableCell>
                    <TableCell className="data-tech">{r.numero_parcelas}x</TableCell>
                    <TableCell>
                      {renderAttachments(r)}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        {renderActions(r)}
                      </TableCell>
                    )}
                  </TableRow>
                  {expandedReceita === r.id && (
                    <TableRow>
                      <TableCell colSpan={canEdit ? 8 : 7} className="bg-muted/50 p-4">
                        {renderSaldoAviso(r)}
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Nº</TableHead>
                              <TableHead>Valor</TableHead>
                              <TableHead>Vencimento</TableHead>
                              <TableHead>Recebimento</TableHead>
                              <TableHead>Forma Pgto</TableHead>
                              <TableHead>Status</TableHead>
                              {canEdit && <TableHead>Ações</TableHead>}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {parcelas.map((p) => {
                              const st = statusParcela(p);
                              return (
                                <TableRow key={p.id} data-parcela-id={p.id} className={`transition-all duration-500 ${classeDestaque(p.id) || (st === 'atrasado' ? 'bg-destructive/5' : '')}`}>
                                  <TableCell className="data-tech">{p.numero_parcela}</TableCell>
                                  <TableCell className="data-tech">{fmt(Number(p.valor))}</TableCell>
                                  <TableCell className="data-tech">{fmtData(p.data_vencimento)}</TableCell>
                                  <TableCell className="data-tech">{fmtData(p.data_recebimento)}</TableCell>
                                  <TableCell className="capitalize">{formaPagamentoContrato(p.forma_pagamento) || '—'}</TableCell>
                                  <TableCell>
                                    {st === 'recebido' && <Badge className="bg-success text-success-foreground">Recebido</Badge>}
                                    {st === 'atrasado' && <Badge variant="destructive">Atrasado</Badge>}
                                    {st === 'pendente' && <Badge variant="secondary">Pendente</Badge>}
                                  </TableCell>
                                  {canEdit && (
                                    <TableCell>
                                      {renderParcelaActions(p)}
                                    </TableCell>
                                  )}
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              ))}
              {receitas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={canEdit ? 8 : 7} className="text-center py-8 text-muted-foreground">
                    Nenhuma receita cadastrada
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
</div>
<div className="md:hidden space-y-3 p-3">
 {receitas.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma receita cadastrada</p>}
 {receitas.map((r) => (
 <Card key={r.id}><CardContent className="p-4 space-y-3">
 <h3 className="font-semibold break-words">{r.descricao}</h3>{renderSaldoBadge(r)}
 <div className="space-y-1 text-sm break-words"><p>Obra: {nomeCentro(r.obra_id, r.obras?.nome)}</p>{r.obra_id === null && r.cliente_nome && <p>Cliente: {r.cliente_nome}</p>}<p className="text-success font-medium">Valor: {fmt(Number(r.valor_total))}</p><p className="first-letter:uppercase">{formaPagamentoContrato(r.forma_pagamento)} · {r.numero_parcelas}x</p></div>
 {renderAttachments(r)}{canEdit && renderActions(r)}
<Button variant="outline" size="sm" aria-expanded={expandedReceita === r.id} onClick={() => onToggleReceita(r.id)}>{expandedReceita === r.id ? 'Ocultar parcelas' : 'Ver parcelas'}</Button>{expandedReceita === r.id && <div className="space-y-2">{renderSaldoAviso(r)}
{parcelas.map(p => <Card key={p.id} data-parcela-id={p.id} className={`transition-all duration-500 ${classeDestaque(p.id)}`}><CardContent className="p-3 space-y-2">
<h4 className="font-medium">Parcela {p.numero_parcela} — {fmt(Number(p.valor))}</h4>
<p className="text-sm">Vencimento: {fmtData(p.data_vencimento)}</p>
<p className="text-sm">Recebimento: {fmtData(p.data_recebimento)}</p>
<p className="text-sm capitalize">{formaPagamentoContrato(p.forma_pagamento) || '—'} · {statusParcela(p)}</p>
{canEdit && renderParcelaActions(p)}
</CardContent></Card>)}
</div>}
 </CardContent></Card>
 ))}
 </div>
        </CardContent>
      </Card>
    </>
  );
}
