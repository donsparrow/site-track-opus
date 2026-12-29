import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Paperclip, X } from 'lucide-react';
import { hojeLocal } from '@/lib/dataLocal';
import { formatarDocumento, validarDocumento } from '@/lib/documento';
import { useCategoriasFinanceiro } from '../hooks/useCategoriasFinanceiro';
import { useNovoLancamento } from '../hooks/useNovoLancamento';
import { gerarParcelas, somaValores, somarDias, TOLERANCIA } from '../parcelasCalc';
import { gerarRecorrencia, type CondicaoLancamento } from '../lancamento';
import { fmt } from '../utils';
import type { ObraOption } from '../types';
import FormaPagamentoSelect from './FormaPagamentoSelect';
import CategoriaFinanceiroSelect from './CategoriaFinanceiroSelect';
import CentroLancamentoSelect from './CentroLancamentoSelect';
interface Linha { valor: string; data_vencimento: string }
export default function NovoLancamentoDialog({ obras, centro, onClose }: { obras: ObraOption[]; centro: string; onClose: () => void }) {
  const [tipo, setTipo] = useState<'receita' | 'despesa'>('receita');
  const [obraId, setObraId] = useState<string | null>(() => centro === 'administrativo' ? null : obras.some(o => o.id === centro) ? centro : '');
  const [categoriaId, setCategoriaId] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(hojeLocal);
  const [condicao, setCondicao] = useState<CondicaoLancamento>('avista');
  const [numero, setNumero] = useState('2');
  const [primeiroVencimento, setPrimeiroVencimento] = useState(() => somarDias(hojeLocal(), 30));
  const [dia, setDia] = useState('1');
  const [primeiroMes, setPrimeiroMes] = useState(() => hojeLocal().slice(0, 7));
  const [ateMes, setAteMes] = useState(() => hojeLocal().slice(0, 7));
  const [jaRecebido, setJaRecebido] = useState(false);
  const [recebidaEm, setRecebidaEm] = useState(hojeLocal);
  const [recebimentoEditado, setRecebimentoEditado] = useState(false);
  const [jaPago, setJaPago] = useState(true);
  const [vencimento, setVencimento] = useState('');
  const [forma, setForma] = useState('pix');
  const [linhasEditadas, setLinhasEditadas] = useState<Linha[] | null>(null);
  const [clienteNome, setClienteNome] = useState('');
  const [documento, setDocumento] = useState('');
  const [docEditando, setDocEditando] = useState(false);
  const [anexoFile, setAnexoFile] = useState<File | null>(null);
  const [tipoAnexo, setTipoAnexo] = useState('nota_fiscal');
  const [chaveEnvio] = useState(() => crypto.randomUUID());
  const [grupoId] = useState(() => crypto.randomUUID());
  const fileRef = useRef<HTMLInputElement>(null);
  const salvando = useRef(false);
  const categoriasQuery = useCategoriasFinanceiro();
  const categorias = categoriasQuery.data ?? [];
  const mutation = useNovoLancamento();
  const categoria = categorias.find(c => c.id === categoriaId && c.tipo === tipo);
  useEffect(() => {
    if (tipo === 'receita' && obraId !== null && !categoriaId) {
      const padrao = categorias.find(c => c.tipo === 'receita' && c.codigo === 'obras_reformas');
      if (padrao) setCategoriaId(padrao.id);
    }
  }, [tipo, obraId, categoriaId, categorias]);
  let erroRecorrencia = '';
  let geradas: Linha[] = [];
  const v = Number(valor), n = Number(numero);
  if (condicao === 'recorrente') {
    try { geradas = gerarRecorrencia(v, Number(dia), primeiroMes, ateMes).map(p => ({ ...p, valor: p.valor.toFixed(2) })); }
    catch (e) { erroRecorrencia = (e as Error).message; }
  } else if (condicao === 'parcelado' && v > 0 && Number.isInteger(n) && n >= 2 && (tipo === 'receita' || n <= 24)) {
    geradas = gerarParcelas(v, n, tipo === 'despesa' ? somarDias(primeiroVencimento, -30) : hojeLocal()).map(p => ({ ...p, valor: p.valor.toFixed(2) }));
  }
  const linhas = condicao === 'parcelado' ? linhasEditadas ?? geradas : geradas;
  const soma = somaValores(linhas.map(p => Number(p.valor)));
  const diferenca = Math.round((soma - v) * 100) / 100;
  const parcelasValidas = condicao === 'avista' || (linhas.length > 0 && linhas.every(p => Number(p.valor) > 0 && p.data_vencimento) && (condicao !== 'parcelado' || (linhas.length === n && Math.abs(diferenca) <= TOLERANCIA)));
  const docValido = ['cpf', 'cnpj'].includes(validarDocumento(documento));
  const clienteValido = tipo !== 'receita' || obraId !== null || (!!clienteNome.trim() && docValido);
  const valido = !!descricao.trim() && !!categoria && v > 0 && !!data && (obraId === null || obras.some(o => o.id === obraId)) && clienteValido && parcelasValidas &&
    !(tipo === 'receita' && condicao === 'avista' && jaRecebido && (!recebidaEm || !forma)) && !(tipo === 'despesa' && condicao === 'avista' && !jaPago && !vencimento);
  const editarLinha = (i: number, campo: keyof Linha, value: string) => setLinhasEditadas(linhas.map((p, idx) => idx === i ? { ...p, [campo]: value } : p));
  const mudarCentro = (id: string | null) => { setObraId(id); setCategoriaId(''); };
  return <Dialog open onOpenChange={open => { if (!open && !mutation.isPending && !salvando.current) onClose(); }}><DialogContent className="inset-0 left-0 top-0 h-[100dvh] w-full max-w-none max-h-none translate-x-0 translate-y-0 rounded-none overflow-y-auto p-4 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-auto sm:w-full sm:max-w-2xl sm:max-h-[90dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:p-6">
    <DialogHeader><DialogTitle className="font-display">Novo lançamento</DialogTitle><DialogDescription>Receita ou despesa da obra ou da empresa, com prévia antes de salvar.</DialogDescription></DialogHeader>
    <form className="space-y-5 min-w-0" onSubmit={async e => {
      e.preventDefault(); if (!valido || mutation.isPending || salvando.current) return; salvando.current = true;
      try { await mutation.mutateAsync({ input: { tipo, condicao, obraId, categoria, descricao, valor: v, data, chaveEnvio, grupoId, clienteNome, clienteDocumento: documento, forma, jaPago, jaRecebido, recebidaEm, vencimento, parcelas: linhas.map(p => ({ valor: Number(p.valor), data_vencimento: p.data_vencimento })) }, centroNome: obraId === null ? 'J&A Administrativo' : obras.find(o => o.id === obraId)?.nome ?? '', anexoFile, tipoAnexo }); onClose(); }
      catch { /* O aviso é mostrado pela mutação; a chave e os dados permanecem para tentar novamente. */ } finally { salvando.current = false; }
    }}>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de lançamento">{(['receita', 'despesa'] as const).map(t => <Button type="button" key={t} variant={tipo === t ? 'default' : 'outline'} aria-pressed={tipo === t} disabled={mutation.isPending} onClick={() => { setTipo(t); setCategoriaId(''); setLinhasEditadas(null); }}>{t === 'receita' ? 'Receita' : 'Despesa'}</Button>)}</div>
      <fieldset disabled={mutation.isPending} className="space-y-4 min-w-0">
      <CentroLancamentoSelect obraId={obraId} onChange={mudarCentro} obras={obras} disabled={mutation.isPending} />
      {tipo === 'receita' && obraId === null && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="lanc-cliente">Cliente (nome) *</Label><Input id="lanc-cliente" value={clienteNome} onChange={e => setClienteNome(e.target.value)} required /></div><div className="space-y-2"><Label htmlFor="lanc-doc">CPF ou CNPJ *</Label><Input id="lanc-doc" value={formatarDocumento(documento)} onChange={e => setDocumento(e.target.value)} onFocus={() => setDocEditando(true)} onBlur={() => setDocEditando(false)} required aria-invalid={!!documento && !docValido && !docEditando} />{documento && !docValido && !docEditando && <p className="text-sm text-destructive" role="alert">CPF ou CNPJ inválido.</p>}</div></div>}
      <CategoriaFinanceiroSelect tipo={tipo} categorias={categorias} value={categoriaId} onChange={setCategoriaId} disabled={mutation.isPending || categoriasQuery.isLoading} />
      {categoriasQuery.isError && <p className="text-sm text-destructive" role="alert">Não foi possível carregar as categorias. <Button type="button" variant="link" onClick={() => categoriasQuery.refetch()}>Tentar novamente</Button></p>}
      <div className="space-y-2"><Label htmlFor="lanc-desc">Descrição *</Label><Input id="lanc-desc" value={descricao} onChange={e => setDescricao(e.target.value)} required /></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="lanc-valor">{condicao === 'recorrente' && tipo === 'receita' ? 'Valor da mensalidade (R$)' : 'Valor (R$)'} *</Label><Input id="lanc-valor" type="number" min="0.01" step="0.01" value={valor} onChange={e => setValor(e.target.value)} required /></div><div className="space-y-2"><Label htmlFor="lanc-data">{tipo === 'receita' ? 'Data do serviço' : 'Data da compra'} *</Label><Input id="lanc-data" type="date" value={data} onChange={e => { setData(e.target.value); if (!recebimentoEditado) setRecebidaEm(e.target.value); }} required /></div></div>
      <div className="space-y-2"><Label>Condição</Label><div className="grid grid-cols-3 gap-2" role="group" aria-label="Condição">{(['avista', 'parcelado', 'recorrente'] as const).map(c => <Button type="button" key={c} variant={condicao === c ? 'default' : 'outline'} aria-pressed={condicao === c} disabled={mutation.isPending} onClick={() => { setCondicao(c); setLinhasEditadas(null); }}>{c === 'avista' ? 'À vista' : c === 'parcelado' ? 'Parcelado' : 'Recorrente'}</Button>)}</div></div>
      {condicao === 'avista' && tipo === 'receita' && <div className="space-y-3"><div className="flex gap-2 items-center"><Checkbox id="lanc-recebido" checked={jaRecebido} onCheckedChange={v => setJaRecebido(v === true)} /><Label htmlFor="lanc-recebido">Já recebido</Label></div>{jaRecebido && <><Label htmlFor="lanc-recebida-em">Data do recebimento</Label><Input id="lanc-recebida-em" type="date" value={recebidaEm} onChange={e => { setRecebidaEm(e.target.value); setRecebimentoEditado(true); }} required /><FormaPagamentoSelect label="Forma do recebimento" value={forma} onChange={setForma} /></>}</div>}
      {condicao === 'avista' && tipo === 'despesa' && <div className="space-y-3"><div className="flex gap-2 items-center"><Checkbox id="lanc-pago" checked={jaPago} onCheckedChange={v => setJaPago(v === true)} /><Label htmlFor="lanc-pago">Já pago</Label></div>{!jaPago && <div className="space-y-2"><Label htmlFor="lanc-vencimento">Vencimento *</Label><Input id="lanc-vencimento" type="date" value={vencimento} onChange={e => setVencimento(e.target.value)} required /></div>}</div>}
      {condicao === 'parcelado' && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="lanc-numero">Número de parcelas</Label><Input id="lanc-numero" type="number" min="2" max={tipo === 'despesa' ? 24 : undefined} value={numero} onChange={e => setNumero(e.target.value)} required /></div>{tipo === 'despesa' && <div className="space-y-2"><Label htmlFor="lanc-primeiro">1º vencimento</Label><Input id="lanc-primeiro" type="date" value={primeiroVencimento} onChange={e => setPrimeiroVencimento(e.target.value)} required /></div>}</div>}
      {condicao === 'recorrente' && <><div className="grid grid-cols-1 sm:grid-cols-3 gap-3"><div className="space-y-2"><Label htmlFor="lanc-dia">Vence todo dia</Label><Input id="lanc-dia" type="number" min="1" max="31" value={dia} onChange={e => setDia(e.target.value)} required /></div><div className="space-y-2"><Label htmlFor="lanc-mes">Primeiro mês</Label><Input id="lanc-mes" type="month" value={primeiroMes} onChange={e => setPrimeiroMes(e.target.value)} required /></div><div className="space-y-2"><Label htmlFor="lanc-ate">Repetir até</Label><Input id="lanc-ate" type="month" value={ateMes} onChange={e => setAteMes(e.target.value)} required /></div></div><p className="text-xs text-muted-foreground">Até 36 meses. Dias inexistentes vencem no último dia do mês.</p>{erroRecorrencia && <p className="text-sm text-destructive" role="alert">{erroRecorrencia}</p>}</>}
      {condicao !== 'avista' && linhas.length > 0 && <div className="space-y-2 min-w-0"><div className="flex justify-between gap-2 items-center"><Label>Prévia dos lançamentos</Label>{condicao === 'parcelado' && linhasEditadas && <Button type="button" size="sm" variant="outline" onClick={() => setLinhasEditadas(null)}>Recalcular parcelas</Button>}</div><div className="rounded-md border overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-2 text-left">Nº</th><th className="p-2 text-left">Vencimento</th><th className="p-2 text-left">Valor (R$)</th></tr></thead><tbody>{linhas.map((l, i) => <tr className="border-t" key={i}><td className="p-2">{i + 1}</td><td className="p-1"><Input className="min-w-[135px]" aria-label={`Vencimento da parcela ${i + 1}`} type="date" value={l.data_vencimento} readOnly={condicao === 'recorrente'} onChange={e => editarLinha(i, 'data_vencimento', e.target.value)} /></td><td className="p-1"><Input className="min-w-[85px]" aria-label={`Valor da parcela ${i + 1}`} type="number" step="0.01" min="0.01" value={l.valor} readOnly={condicao === 'recorrente'} onChange={e => editarLinha(i, 'valor', e.target.value)} /></td></tr>)}</tbody></table><div className="border-t p-3 space-y-1"><p>Soma das parcelas: <strong>{fmt(soma)}</strong></p>{condicao === 'parcelado' && <><p>Valor total: {fmt(v)} · Diferença: {fmt(diferenca)}</p>{Math.abs(diferenca) > TOLERANCIA && <p role="alert" className="text-destructive">A soma das parcelas deve ser igual ao valor total.</p>}</>}</div></div></div>}
      {tipo === 'despesa' && <FormaPagamentoSelect value={forma} onChange={setForma} />}
      <div className="space-y-2"><Label>Anexo (NF ou boleto)</Label><input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={e => setAnexoFile(e.target.files?.[0] ?? null)} /><div className="flex flex-wrap gap-2 items-center"><Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><Paperclip className="h-4 w-4 mr-2" />Anexar arquivo</Button>{anexoFile && <><span className="text-sm break-all">{anexoFile.name}</span><Button type="button" size="icon" variant="ghost" aria-label="Remover anexo" onClick={() => { setAnexoFile(null); if (fileRef.current) fileRef.current.value = ''; }}><X className="h-4 w-4" /></Button><Select value={tipoAnexo} onValueChange={setTipoAnexo}><SelectTrigger className="w-40" aria-label="Tipo do anexo"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="nota_fiscal">Nota Fiscal</SelectItem><SelectItem value="boleto">Boleto</SelectItem></SelectContent></Select></>}</div>{condicao !== 'avista' && anexoFile && <p className="text-xs text-muted-foreground">O anexo ficará no primeiro lançamento.</p>}</div>
      </fieldset>
      <div className="flex gap-2 border-t pt-4"><Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancelar</Button><Button type="submit" disabled={!valido || mutation.isPending} className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90">{mutation.isPending ? 'Salvando…' : 'Salvar'}</Button></div>
    </form>
  </DialogContent></Dialog>;
}
