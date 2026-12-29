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
import { useParcelasRecebidas } from '@/features/financeiro/hooks/useParcelas';
import { useAnexosFinanceiro } from '@/features/financeiro/hooks/useAnexosFinanceiro';
import { useFinanceiroMutations } from '@/features/financeiro/hooks/useFinanceiroMutations';
import { gerarRelatorioNotas } from '@/features/financeiro/relatorioNotas';
import { downloadAnexo } from '@/features/financeiro/anexoDownload';

import BarraFiltrosFinanceiro from '@/features/financeiro/components/BarraFiltrosFinanceiro';
import { lerFiltrosFinanceiros, salvarFiltrosFinanceiros, periodoFinanceiro, nomeCentro } from '@/features/financeiro/filtros';
import ErroCarregamento from '@/features/financeiro/components/ErroCarregamento';
import TabelaSkeleton from '@/features/financeiro/components/TabelaSkeleton';
import TabelaReceitas from '@/features/financeiro/components/TabelaReceitas';
import TabelaDespesas from '@/features/financeiro/components/TabelaDespesas';
import NotasFiscaisTab from '@/features/financeiro/components/NotasFiscaisTab';
import ExtratoFinanceiro from '@/features/financeiro/components/ExtratoFinanceiro';
import NovaReceitaDialog from '@/features/financeiro/components/NovaReceitaDialog';
import NovaDespesaDialog from '@/features/financeiro/components/NovaDespesaDialog';
import AnexoUploadDialog from '@/features/financeiro/components/AnexoUploadDialog';
import EditarReceitaDialog from '@/features/financeiro/components/EditarReceitaDialog';
import EditarParcelaDialog from '@/features/financeiro/components/EditarParcelaDialog';
import EditarDespesaDialog from '@/features/financeiro/components/EditarDespesaDialog';
import ReceberParcelaDialog from '@/features/financeiro/components/ReceberParcelaDialog';
import SaldoParcelaDialog from '@/features/financeiro/components/SaldoParcelaDialog';
import ConfirmarExclusaoDialog from '@/features/financeiro/components/ConfirmarExclusaoDialog';
import type { DespesaComObra, Parcela, ReceitaComObra, TipoRegistroAnexo } from '@/features/financeiro/types';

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
  const [aba, setAba] = useState(() => (searchParams.get('aba') === 'receitas' ? 'receitas' : 'visao'));
  const [expandedReceita, setExpandedReceita] = useState<string | null>(() => searchParams.get('receita'));
  const [destaqueParcelaId, setDestaqueParcelaId] = useState<string | null>(() => searchParams.get('parcela'));
  // Obra vinda do link: aplicada só quando a lista de obras estiver carregada.
  const [obraDoLink, setObraDoLink] = useState<string | null>(() => searchParams.get('obra'));
  const [previewAnexo, setPreviewAnexo] = useState<AnexoPreviewTarget | null>(null);

  const [receitaOpen, setReceitaOpen] = useState(false);
  const [despesaOpen, setDespesaOpen] = useState(false);
  const [anexoAlvo, setAnexoAlvo] = useState<{ id: string; tipo: TipoRegistroAnexo } | null>(null);
  const [editReceita, setEditReceita] = useState<ReceitaComObra | null>(null);
  const [editParcela, setEditParcela] = useState<Parcela | null>(null);
  const [editDespesa, setEditDespesa] = useState<DespesaComObra | null>(null);
  const [pagarDespesaAlvo, setPagarDespesaAlvo] = useState<DespesaComObra | null>(null);
  const [desfazerPagamentoAlvo, setDesfazerPagamentoAlvo] = useState<DespesaComObra | null>(null);
  const pagamento = usePagamentoDespesa();
  const [receberAlvo, setReceberAlvo] = useState<Parcela | null>(null);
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
    if (pAba === 'receitas') setAba('receitas');
    if (pObra) setObraDoLink(pObra);
    if (pReceita) setExpandedReceita(pReceita);
    if (pParcela) setDestaqueParcelaId(pParcela);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!obraDoLink || !obrasReady) return;
    if (obras.some((o) => o.id === obraDoLink)) setFilterObra(obraDoLink);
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
  const despesasQuery = useDespesas(scope);
  const recebidasQuery = useParcelasRecebidas({ ...scope, enabled: aba === 'extrato' });
  const { anexos } = useAnexosFinanceiro();
  const m = useFinanceiroMutations();

  const { receitas } = receitasQuery;
  const { despesas } = despesasQuery;
  const anexosDoCentro = anexos.filter(a => a.tipo_registro === 'receita' ? receitas.some(r => r.id === a.registro_id) : despesas.some(d => d.id === a.registro_id));
  const exportarNotas = async () => {
    const [r, d] = await Promise.all([receitasQuery.refetch(), despesasQuery.refetch()]);
    if (r.isError || d.isError) return;
    const rs = r.data ?? [], ds = d.data ?? [];
    const documentos = anexos.filter(a => a.tipo_registro === 'receita' ? rs.some(x => x.id === a.registro_id) : ds.some(x => x.id === a.registro_id));
    gerarRelatorioNotas(documentos, rs, ds);
  };

  const carregando = obrasLoading || receitasQuery.isLoading || despesasQuery.isLoading || (aba === 'extrato' && recebidasQuery.isLoading);
  const erro = aba !== 'visao' && (receitasQuery.isError || despesasQuery.isError || (aba === 'extrato' && recebidasQuery.isError));

  const recarregar = () => { receitasQuery.refetch(); despesasQuery.refetch(); if (aba === 'extrato') recebidasQuery.refetch(); };

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <h1 className="text-2xl md:text-3xl font-display font-bold">Financeiro</h1>
        <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={exportarNotas}>
          <FileText className="h-4 w-4 mr-1" /> Relatório Notas Fiscais
        </Button>
      </div>

      <BarraFiltrosFinanceiro obras={obras} filtros={filtros} onChange={setFiltros} />
      {!periodoValido && <p className="mb-4 text-sm text-destructive" role="alert">Informe um período válido: início não pode ser posterior ao fim.</p>}

      {erro ? (
        <ErroCarregamento onRetry={recarregar} />
      ) : (
        <Tabs value={aba} onValueChange={setAba}>
          <div className="mb-6 overflow-x-auto"><TabsList className="w-max">
            <TabsTrigger value="visao"><BarChart3 className="h-4 w-4 mr-1" />Visão Geral</TabsTrigger>
            <TabsTrigger value="receitas">Receitas ({receitas.length})</TabsTrigger>
            <TabsTrigger value="despesas">Despesas ({despesas.length})</TabsTrigger>
            <TabsTrigger value="extrato">Extrato</TabsTrigger>
            <TabsTrigger value="notas">Notas Fiscais</TabsTrigger>
          </TabsList></div>

          <TabsContent value="visao">
            {periodoValido && <Suspense fallback={<TabelaSkeleton />}><VisaoGeralFinanceiro inicio={periodo.inicio} fim={periodo.fim} centro={filterObra} /></Suspense>}
          </TabsContent>

          <TabsContent value="extrato">
            {carregando ? (
              <TabelaSkeleton />
            ) : (
              <ExtratoFinanceiro
                dataInicio={periodo.inicio}
                dataFim={periodo.fim}
                parcelasRecebidas={recebidasQuery.parcelasRecebidas}
                despesas={despesas.map((d) => ({
                  id: d.id,
                  valor: Number(d.valor),
                  data: d.data,
                  status: d.status,
                  data_pagamento: d.data_pagamento,
                  descricao: d.descricao,
                  obra_nome: nomeCentro(d.obra_id, d.obras?.nome),
                }))}
              />
            )}
          </TabsContent>

          <TabsContent value="receitas">
            {carregando ? (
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
                onNovaReceita={() => setReceitaOpen(true)}
                onEditarReceita={setEditReceita}
                onExcluirReceita={setExcluirReceitaId}
                onEditarParcela={setEditParcela}
                onExcluirParcela={setExcluirParcelaAlvo}
                onReceberParcela={setReceberAlvo}
                onCriarParcelaSaldo={setSaldoReceitaId}
                onAnexar={(id) => setAnexoAlvo({ id, tipo: 'receita' })}
                onPreviewAnexo={setPreviewAnexo}
              />
            )}
          </TabsContent>

          <TabsContent value="despesas">
            {carregando ? (
              <TabelaSkeleton />
            ) : (
              <TabelaDespesas
                despesas={despesas}
                anexos={anexos}
                canEdit={podeEditar}
                canCreate={podeCriar}
                isAdmin={isAdmin}
                onPagarDespesa={setPagarDespesaAlvo}
                onDesfazerPagamento={setDesfazerPagamentoAlvo}
                onNovaDespesa={() => setDespesaOpen(true)}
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

      <NovaReceitaDialog open={receitaOpen} onOpenChange={setReceitaOpen} />
      <NovaDespesaDialog open={despesaOpen} onOpenChange={setDespesaOpen} />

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
        open={!!editReceita}
        onOpenChange={(o) => { if (!o) setEditReceita(null); }}
        onSubmit={(values) => {
          if (!editReceita) return;
          m.editarReceita.mutate({ id: editReceita.id, ...values }, { onSuccess: () => setEditReceita(null) });
        }}
      />

      <EditarParcelaDialog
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

      <SaldoParcelaDialog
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
