import { useAcoesModulo } from '@/hooks/useAcoesModulo';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart3, FileText } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import AnexoPreviewDialog, { AnexoPreviewTarget } from '@/components/AnexoPreviewDialog';

import { useObrasFinanceiro } from '@/features/financeiro/hooks/useObrasFinanceiro';
import { useReceitas } from '@/features/financeiro/hooks/useReceitas';
import { useDespesas } from '@/features/financeiro/hooks/useDespesas';
import { usePagamentoDespesa } from '@/features/financeiro/hooks/usePagamentoDespesa';
import PagarDespesaDialog from '@/features/financeiro/components/PagarDespesaDialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useAnexosFinanceiro } from '@/features/financeiro/hooks/useAnexosFinanceiro';
import { useFinanceiroMutations } from '@/features/financeiro/hooks/useFinanceiroMutations';
import { gerarRelatorioNotas } from '@/features/financeiro/relatorioNotas';
import { downloadAnexo } from '@/features/financeiro/anexoDownload';

import BarraFiltrosFinanceiro from '@/features/financeiro/components/BarraFiltrosFinanceiro';
import { lerFiltrosFinanceiros, salvarFiltrosFinanceiros, periodoFinanceiro } from '@/features/financeiro/filtros';
import ErroCarregamento from '@/features/financeiro/components/ErroCarregamento';
import TabelaSkeleton from '@/features/financeiro/components/TabelaSkeleton';
import TabelaReceitas from '@/features/financeiro/components/TabelaReceitas';
import { Badge } from '@/components/ui/badge';
import { useParcelasLista } from '@/features/financeiro/hooks/useParcelasLista';
import { abaFinanceiro, atendeChip, contaParcela, contaDespesa, type ChipConta } from '@/features/financeiro/contas';
import { toast } from 'sonner';
import EditarRecebivelDialog from '@/features/financeiro/components/EditarRecebivelDialog';
import type { ParcelaLista } from '@/features/financeiro/contas';
import ReduzirTotalReceitaDialog from '@/features/financeiro/components/ReduzirTotalReceitaDialog';
import { edicaoParcelaUnica } from '@/features/financeiro/edicaoParcela';
import ParcelasReceber from '@/features/financeiro/components/ParcelasReceber';
import TabelaDespesas from '@/features/financeiro/components/TabelaDespesas';
import NotasFiscaisTab from '@/features/financeiro/components/NotasFiscaisTab';
import NovoLancamentoDialog from '@/features/financeiro/components/NovoLancamentoDialog';
import AnexoUploadDialog from '@/features/financeiro/components/AnexoUploadDialog';
import EditarReceitaDialog from '@/features/financeiro/components/EditarReceitaDialog';
import EditarParcelaDialog from '@/features/financeiro/components/EditarParcelaDialog';
import EditarDespesaDialog from '@/features/financeiro/components/EditarDespesaDialog';
import ReceberParcelaDialog from '@/features/financeiro/components/ReceberParcelaDialog';
import SaldoParcelaDialog from '@/features/financeiro/components/SaldoParcelaDialog';
import ConfirmarExclusaoDialog from '@/features/financeiro/components/ConfirmarExclusaoDialog';
import type { DespesaComObra, Parcela, ReceitaComObra, TipoRegistroAnexo } from '@/features/financeiro/types';

const FluxoCaixaFinanceiro = lazy(() => import('@/features/financeiro/components/FluxoCaixaFinanceiro'));
const DreGerencial = lazy(() => import('@/features/financeiro/components/DreGerencial'));
const RentabilidadeObras = lazy(() => import('@/features/financeiro/components/RentabilidadeObras'));
const VisaoGeralFinanceiro = lazy(() => import('@/features/financeiro/components/VisaoGeralFinanceiro'));

export default function Financeiro() {
  const { role, user } = useAuth();
  const { podeCriar, podeEditar } = useAcoesModulo('financeiro');
  const isAdmin = role === 'admin' || role === 'super_admin';

  const [searchParams, setSearchParams] = useSearchParams();
  const [filtros, setFiltros] = useState(() => lerFiltrosFinanceiros(user?.id ?? ''));
  const filterObra = filtros.centro;
  const setFilterObra = (centro: string) => setFiltros(prev => ({ ...prev, centro }));
  const periodo = periodoFinanceiro(filtros.periodo, undefined, filtros.inicio, filtros.fim);
  const periodoValido = !!periodo.inicio && !!periodo.fim && periodo.inicio <= periodo.fim;
  const [aba, setAba] = useState(() => abaFinanceiro(searchParams.get('aba')));
  const [chipInicial, setChipInicial] = useState<{ chip: ChipConta; clique: number }>({ chip: 'aberto', clique: 0 });
  const abrirContas = (destino: 'receber' | 'pagar', chip: ChipConta) => {
    setChipInicial(prev => ({ chip, clique: prev.clique + 1 }));
    if (destino === 'receber') setModoReceber('parcelas');
    setAba(destino);
  };
  const [modoReceber, setModoReceber] = useState(() => searchParams.get('aba') === 'receitas' || searchParams.get('parcela') ? 'contratos' : 'parcelas');
  const [expandedReceita, setExpandedReceita] = useState<string | null>(() => searchParams.get('receita'));
  const [destaqueParcelaId, setDestaqueParcelaId] = useState<string | null>(() => searchParams.get('parcela'));
  // Obra vinda do link: aplicada só quando a lista de obras estiver carregada.
  const [obraDoLink, setObraDoLink] = useState<string | null>(() => searchParams.get('obra'));
  const [previewAnexo, setPreviewAnexo] = useState<AnexoPreviewTarget | null>(null);

  const [lancamentoOpen, setLancamentoOpen] = useState(false);
  const [anexoAlvo, setAnexoAlvo] = useState<{ id: string; tipo: TipoRegistroAnexo } | null>(null);
  const [editReceita, setEditReceita] = useState<ReceitaComObra | null>(null);
  const [editRecebivel, setEditRecebivel] = useState<{ parcela: Parcela; receita: ReceitaComObra } | null>(null);
  const [dicaContrato, setDicaContrato] = useState(false);
  const [editParcela, setEditParcela] = useState<Parcela | null>(null);
  const [editDespesa, setEditDespesa] = useState<DespesaComObra | null>(null);
  const [pagarDespesaAlvo, setPagarDespesaAlvo] = useState<DespesaComObra | null>(null);
  const [desfazerPagamentoAlvo, setDesfazerPagamentoAlvo] = useState<DespesaComObra | null>(null);
  const pagamento = usePagamentoDespesa();
  const [receberAlvo, setReceberAlvo] = useState<Parcela | null>(null);
  const [reduzirTotal, setReduzirTotal] = useState<{ id: string; total: number; soma: number } | null>(null);
  const [saldoReceitaId, setSaldoReceitaId] = useState<string | null>(null);
  const [excluirReceitaId, setExcluirReceitaId] = useState<string | null>(null);
  const [excluirDespesaId, setExcluirDespesaId] = useState<string | null>(null);
  const [excluirParcelaAlvo, setExcluirParcelaAlvo] = useState<Parcela | null>(null);

  const { obras, isSuccess: obrasReady, isLoading: obrasLoading } = useObrasFinanceiro();

  // Link vindo do Dashboard: guarda no estado local e limpa o endereço.
  useEffect(() => {
    const pAba = searchParams.get('aba');
    const pObra = searchParams.get('obra');
    const pReceita = searchParams.get('receita');
    const pParcela = searchParams.get('parcela');
    if (!pAba && !pObra && !pReceita && !pParcela) return;
    if (pAba) setAba(abaFinanceiro(pAba));
    if (pAba === 'receitas' || pParcela) { setAba('receber'); setModoReceber('contratos'); }
    if (pObra) setObraDoLink(pObra);
    if (pReceita) setExpandedReceita(pReceita);
    if (pParcela) setDestaqueParcelaId(pParcela);
    setSearchParams(prev => { const next = new URLSearchParams(prev); ['aba', 'obra', 'receita', 'parcela'].forEach(k => next.delete(k)); return next; }, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!obraDoLink || !obrasReady) return;
    if (obraDoLink === 'administrativo' || obras.some((o) => o.id === obraDoLink)) setFilterObra(obraDoLink);
    setObraDoLink(null);
  }, [obraDoLink, obrasReady, obras]);
  useEffect(() => {
    if (user && !obraDoLink) salvarFiltrosFinanceiros(user.id, filtros);
  }, [filtros, user, obraDoLink]);
  useEffect(() => {
    if (obrasReady && !obraDoLink && !['todos', 'administrativo'].includes(filterObra) && !obras.some(o => o.id === filterObra)) {
      setFiltros(prev => ({ ...prev, centro: 'todos' }));
    }
  }, [obrasReady, obraDoLink, obras, filterObra]);
  const scope = { filterObra, obras, obrasReady, enabled: aba !== 'visao' };
  const receitasQuery = useReceitas(scope);
  const despesasQuery = useDespesas({ ...scope, enabled: true });
  const parcelasListaQuery = useParcelasLista(scope);
  const parcelasLista = parcelasListaQuery.data ?? [];
  useEffect(() => {
    if (!destaqueParcelaId) return;
    const parcela = parcelasLista.find(p => p.id === destaqueParcelaId);
    if (parcela) setExpandedReceita(parcela.receita_id);
  }, [destaqueParcelaId, parcelasListaQuery.data]);
  const vencidasReceber = parcelasLista.map(contaParcela).filter(c => atendeChip(c, 'vencidas', periodo.inicio, periodo.fim)).length;
  const vencidasPagar = despesasQuery.despesas.map(contaDespesa).filter(c => atendeChip(c, 'vencidas', periodo.inicio, periodo.fim)).length;
  const { anexos } = useAnexosFinanceiro();
  const m = useFinanceiroMutations();

  const { receitas } = receitasQuery;
  const { despesas } = despesasQuery;
  const abrirContrato = (p: ParcelaLista) => { setModoReceber('contratos'); setExpandedReceita(p.receita_id); setDestaqueParcelaId(p.id); };
  const abrirEdicaoParcela = (p: Parcela) => {
    if (!podeEditar) return;
    const receita = receitas.find(r => r.id === p.receita_id);
    if (!receita) { toast.error('Não foi possível carregar o contrato. Tente novamente.'); receitasQuery.refetch(); return; }
    if (edicaoParcelaUnica(receita)) setEditRecebivel({ parcela: p, receita });
    else { setDicaContrato(true); setEditParcela(p); }
  };
  const anexosDoCentro = anexos.filter(a => a.tipo_registro === 'receita' ? receitas.some(r => r.id === a.registro_id) : despesas.some(d => d.id === a.registro_id));
  const exportarNotas = async () => {
    const [r, d] = await Promise.all([receitasQuery.refetch(), despesasQuery.refetch()]);
    if (r.isError || d.isError) return;
    const rs = r.data ?? [], ds = d.data ?? [];
    const documentos = anexos.filter(a => a.tipo_registro === 'receita' ? rs.some(x => x.id === a.registro_id) : ds.some(x => x.id === a.registro_id));
    gerarRelatorioNotas(documentos, rs, ds);
  };

  const carregando = obrasLoading || receitasQuery.isLoading || despesasQuery.isLoading;
  const erro = ['receber', 'pagar', 'notas'].includes(aba) && (receitasQuery.isError || despesasQuery.isError);

  const recarregar = () => { receitasQuery.refetch(); despesasQuery.refetch(); };

  const centroNome = filterObra === 'todos' ? 'Todos os centros' : filterObra === 'administrativo' ? 'J&A Administrativo' : obras.find(o => o.id === filterObra)?.nome ?? 'Obra';
  if (!isAdmin) return <p role="alert">Sem permissão para acessar o Financeiro.</p>;

  return (
    <div className="min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <h1 className="text-2xl md:text-3xl font-display font-bold">Financeiro</h1>
        <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={exportarNotas}>
          <FileText className="h-4 w-4 mr-1" /> Relatório Notas Fiscais
        </Button>
      </div>

      <BarraFiltrosFinanceiro obras={obras} filtros={filtros} onChange={setFiltros} podeCriar={podeCriar} onNovoLancamento={() => setLancamentoOpen(true)} />
      {!periodoValido && <p className="mb-4 text-sm text-destructive" role="alert">Informe um período válido: início não pode ser posterior ao fim.</p>}

      {erro ? (
        <ErroCarregamento onRetry={recarregar} />
      ) : (
        <Tabs value={aba} onValueChange={setAba}>
          <div className="mb-6 overflow-x-auto"><TabsList className="w-max">
            <TabsTrigger value="visao"><BarChart3 className="h-4 w-4 mr-1" />Visão Geral</TabsTrigger>
            <TabsTrigger value="receber">A Receber{vencidasReceber > 0 && <Badge variant="destructive" className="ml-2">{vencidasReceber}</Badge>}</TabsTrigger>
            <TabsTrigger value="pagar">A Pagar{vencidasPagar > 0 && <Badge variant="destructive" className="ml-2">{vencidasPagar}</Badge>}</TabsTrigger>
            <TabsTrigger value="fluxo">Fluxo de Caixa</TabsTrigger>
            {isAdmin && <TabsTrigger value="dre">DRE Gerencial</TabsTrigger>}
            {isAdmin && <TabsTrigger value="rentabilidade">Rentabilidade por Obra</TabsTrigger>}
            <TabsTrigger value="notas">Notas Fiscais</TabsTrigger>
          </TabsList></div>

          <TabsContent value="visao">
            {periodoValido && <Suspense fallback={<TabelaSkeleton />}><VisaoGeralFinanceiro onAbrir={abrirContas} inicio={periodo.inicio} fim={periodo.fim} centro={filterObra} /></Suspense>}
          </TabsContent>

          <TabsContent value="fluxo">
            {periodoValido && <Suspense fallback={<TabelaSkeleton />}><FluxoCaixaFinanceiro inicio={periodo.inicio} fim={periodo.fim} centro={filterObra} centroNome={centroNome} /></Suspense>}
          </TabsContent>
          {isAdmin && <TabsContent value="dre">
            {periodoValido && <Suspense fallback={<TabelaSkeleton />}><DreGerencial fim={periodo.fim} centro={filterObra} centroNome={centroNome} /></Suspense>}
          </TabsContent>}
          {isAdmin && <TabsContent value="rentabilidade">
            {periodoValido && <Suspense fallback={<TabelaSkeleton />}><RentabilidadeObras centro={filterObra} onVerLancamentos={id => { setFilterObra(id); setAba('pagar'); }} /></Suspense>}
          </TabsContent>}

          <TabsContent value="receber">
            <div className="flex gap-2 mb-4" role="group" aria-label="Visualização A Receber"><Button variant={modoReceber === 'parcelas' ? 'default' : 'outline'} aria-pressed={modoReceber === 'parcelas'} onClick={() => setModoReceber('parcelas')}>Parcelas</Button><Button variant={modoReceber === 'contratos' ? 'default' : 'outline'} aria-pressed={modoReceber === 'contratos'} onClick={() => setModoReceber('contratos')}>Contratos</Button></div>
            {modoReceber === 'parcelas' ? (parcelasListaQuery.isLoading ? <TabelaSkeleton /> : parcelasListaQuery.isError ? <ErroCarregamento onRetry={() => parcelasListaQuery.refetch()} /> : <ParcelasReceber key={`${filterObra}-${chipInicial.clique}`} chipInicial={chipInicial.chip} parcelas={parcelasLista} inicio={periodo.inicio} fim={periodo.fim} podeEditar={podeEditar} onReceber={setReceberAlvo} onEditar={abrirEdicaoParcela} onAbrirContrato={abrirContrato} />) : carregando ? (
              <TabelaSkeleton />
            ) : (
              <TabelaReceitas
                receitas={receitas}
                anexos={anexos}
                canEdit={podeEditar}
                canCreate={podeCriar}
                isAdmin={isAdmin}
                expandedReceita={expandedReceita}
                destaqueParcelaId={destaqueParcelaId}
                onToggleReceita={(id) => setExpandedReceita((prev) => (prev === id ? null : id))}
                onEditarReceita={setEditReceita}
                onExcluirReceita={setExcluirReceitaId}
                onEditarParcela={abrirEdicaoParcela}
                onReduzirTotal={r => setReduzirTotal({ id: r.id, total: Number(r.valor_total), soma: (r.parcelas ?? []).reduce((s, p) => s + Number(p.valor), 0) })}
                onExcluirParcela={setExcluirParcelaAlvo}
                onReceberParcela={setReceberAlvo}
                onCriarParcelaSaldo={setSaldoReceitaId}
                onAnexar={(id) => setAnexoAlvo({ id, tipo: 'receita' })}
                onPreviewAnexo={setPreviewAnexo}
              />
            )}
          </TabsContent>

          <TabsContent value="pagar">
            {carregando ? (
              <TabelaSkeleton />
            ) : (
              <TabelaDespesas key={`${filterObra}-${chipInicial.clique}`} chipInicial={chipInicial.chip}
                inicio={periodo.inicio}
                fim={periodo.fim}
                despesas={despesas}
                anexos={anexos}
                canEdit={podeEditar}
                isAdmin={isAdmin}
                onPagarDespesa={setPagarDespesaAlvo}
                onDesfazerPagamento={setDesfazerPagamentoAlvo}
                onEditarDespesa={setEditDespesa}
                onExcluirDespesa={setExcluirDespesaId}
                onAnexar={(id) => setAnexoAlvo({ id, tipo: 'despesa' })}
                onPreviewAnexo={setPreviewAnexo}
              />
            )}
          </TabsContent>

          <TabsContent value="notas">
            <NotasFiscaisTab
              anexos={anexosDoCentro}
              receitas={receitas}
              despesas={despesas}
              onExportar={() => gerarRelatorioNotas(anexosDoCentro, receitas, despesas)}
              onPreviewAnexo={setPreviewAnexo}
            />
          </TabsContent>
        </Tabs>
      )}

      {/* ===== DIALOGS ===== */}
      {podeEditar && pagarDespesaAlvo && <PagarDespesaDialog key={pagarDespesaAlvo.id}
        descricao={pagarDespesaAlvo.descricao} pending={pagamento.isPending}
        onClose={() => setPagarDespesaAlvo(null)}
        onConfirm={(data, forma) => pagamento.mutate({ id: pagarDespesaAlvo.id, acao: 'pagar', data, forma }, {
          onSuccess: () => setPagarDespesaAlvo(null),
        })}
      />}
      <AlertDialog open={podeEditar && !!desfazerPagamentoAlvo} onOpenChange={open => { if (!open && !pagamento.isPending) setDesfazerPagamentoAlvo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Desfazer pagamento</AlertDialogTitle>
            <AlertDialogDescription>O pagamento de “{desfazerPagamentoAlvo?.descricao}” será desfeito. A despesa voltará a ficar pendente, sem data de pagamento.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel disabled={pagamento.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={pagamento.isPending} onClick={e => {
              e.preventDefault();
              if (desfazerPagamentoAlvo) pagamento.mutate({ id: desfazerPagamentoAlvo.id, acao: 'desfazer' }, {
                onSuccess: () => setDesfazerPagamentoAlvo(null),
              });
            }}>{pagamento.isPending ? 'Salvando…' : 'Confirmar desfazer'}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AnexoPreviewDialog
        anexo={previewAnexo}
        onOpenChange={(o) => { if (!o) setPreviewAnexo(null); }}
        onDownload={downloadAnexo}
      />

      {podeCriar && lancamentoOpen && <NovoLancamentoDialog obras={obras} centro={filterObra} onClose={() => setLancamentoOpen(false)} />}

      <AnexoUploadDialog
        open={!!anexoAlvo}
        onOpenChange={(o) => { if (!o) setAnexoAlvo(null); }}
        registroId={anexoAlvo?.id ?? null}
        tipoRegistro={anexoAlvo?.tipo ?? 'receita'}
        uploading={m.uploadAnexos.isPending}
        onUpload={(tipoAnexo, files) => {
          if (!anexoAlvo) return;
          m.uploadAnexos.mutate(
            { registroId: anexoAlvo.id, tipoRegistro: anexoAlvo.tipo, tipoAnexo, files },
            { onSuccess: () => setAnexoAlvo(null) },
          );
        }}
      />

      <EditarReceitaDialog
        receita={editReceita}
        pending={m.editarReceita.isPending}
        open={!!editReceita}
        onOpenChange={(o) => { if (!o) setEditReceita(null); }}
        onSubmit={(values) => {
          if (!editReceita) return;
          m.editarReceita.mutate({ id: editReceita.id, ...values }, { onSuccess: () => setEditReceita(null) });
        }}
      />

      {editRecebivel && <EditarRecebivelDialog key={editRecebivel.parcela.id} parcela={editRecebivel.parcela} receita={editRecebivel.receita} pending={m.editarRecebivel.isPending} onClose={() => setEditRecebivel(null)} onEditarCliente={() => { setEditReceita(editRecebivel.receita); setEditRecebivel(null); }} onSubmit={values => m.editarRecebivel.mutate({ parcelaId: editRecebivel.parcela.id, ...values }, { onSuccess: () => setEditRecebivel(null) })} />}

      <EditarParcelaDialog
        dicaContrato={dicaContrato}
        parcela={editParcela}
        valorTotalReceita={(() => {
          const r = receitas.find((x) => x.id === editParcela?.receita_id);
          return r ? Number(r.valor_total) : null;
        })()}
        open={!!editParcela}
        onOpenChange={(o) => { if (!o) setEditParcela(null); }}
        onSubmit={(values) => {
          if (!editParcela) return;
          m.editarParcela.mutate(
            { id: editParcela.id, receita_id: editParcela.receita_id, ...values },
            {
              onSuccess: () => {
                const reduziu = values.valor < Number(editParcela.valor);
                const receitaId = editParcela.receita_id;
                setEditParcela(null);
                if (reduziu) setSaldoReceitaId(receitaId);
              },
            },
          );
        }}
      />

      <EditarDespesaDialog
        despesa={editDespesa}
        pending={m.editarDespesa.isPending}
        open={!!editDespesa}
        onOpenChange={(o) => { if (!o) setEditDespesa(null); }}
        onSubmit={(values) => {
          if (!editDespesa) return;
          m.editarDespesa.mutate({ original: editDespesa, ...values }, { onSuccess: () => setEditDespesa(null) });
        }}
      />

      <ReceberParcelaDialog
        open={!!receberAlvo}
        onOpenChange={(o) => { if (!o) setReceberAlvo(null); }}
        onConfirm={(formaPagamento, dataRecebimento) => {
          if (!receberAlvo) return;
          m.receberParcela.mutate({
            parcelaId: receberAlvo.id,
            receitaId: receberAlvo.receita_id,
            formaPagamento,
            dataRecebimento,
          });
          setReceberAlvo(null);
        }}
      />

      <ReduzirTotalReceitaDialog alvo={reduzirTotal} pending={m.ajustarTotalReceita.isPending}
        onClose={() => setReduzirTotal(null)}
        onConfirm={() => { if (reduzirTotal) m.ajustarTotalReceita.mutate(reduzirTotal.id, { onSuccess: () => { setReduzirTotal(null); setSaldoReceitaId(null); } }); }} />

      <SaldoParcelaDialog
        podeReduzir={podeEditar}
        onReduzir={soma => { if (saldoReceitaId) setReduzirTotal({ id: saldoReceitaId, total: Number(receitas.find(r => r.id === saldoReceitaId)?.valor_total ?? 0), soma }); }}
        receitaId={saldoReceitaId}
        valorTotal={Number(receitas.find((x) => x.id === saldoReceitaId)?.valor_total ?? 0)}
        pending={m.criarParcelaSaldo.isPending}
        onOpenChange={(o) => { if (!o) setSaldoReceitaId(null); }}
        onCriar={(values) => {
          if (!saldoReceitaId) return;
          m.criarParcelaSaldo.mutate(
            { receitaId: saldoReceitaId, ...values },
            { onSuccess: () => setSaldoReceitaId(null) },
          );
        }}
      />

      <ConfirmarExclusaoDialog
        open={!!excluirReceitaId}
        onOpenChange={(o) => { if (!o) setExcluirReceitaId(null); }}
        titulo="Excluir Receita"
        descricao="Tem certeza que deseja excluir esta receita e todas as parcelas vinculadas?"
        onConfirm={() => {
          if (excluirReceitaId) m.excluirReceita.mutate(excluirReceitaId);
          setExcluirReceitaId(null);
        }}
      />

      <ConfirmarExclusaoDialog
        open={!!excluirDespesaId}
        onOpenChange={(o) => { if (!o) setExcluirDespesaId(null); }}
        titulo="Excluir Despesa"
        descricao="Tem certeza que deseja excluir esta despesa?"
        onConfirm={() => {
          if (excluirDespesaId) m.excluirDespesa.mutate(excluirDespesaId);
          setExcluirDespesaId(null);
        }}
      />

      <ConfirmarExclusaoDialog
        open={!!excluirParcelaAlvo}
        onOpenChange={(o) => { if (!o) setExcluirParcelaAlvo(null); }}
        titulo="Excluir Parcela"
        descricao={
          excluirParcelaAlvo?.data_recebimento
            ? 'Esta parcela já foi marcada como recebida. Tem certeza que deseja excluí-la?'
            : 'Tem certeza que deseja excluir esta parcela?'
        }
        onConfirm={() => {
          if (excluirParcelaAlvo) {
            m.excluirParcela.mutate({ id: excluirParcelaAlvo.id, receitaId: excluirParcelaAlvo.receita_id });
          }
          setExcluirParcelaAlvo(null);
        }}
      />
    </div>
  );
}
