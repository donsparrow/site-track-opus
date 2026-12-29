import { useAcoesModulo } from '@/hooks/useAcoesModulo';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart3, FileText } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import AnexoPreviewDialog, { AnexoPreviewTarget } from '@/components/AnexoPreviewDialog';

import { useObrasFinanceiro } from '@/features/financeiro/hooks/useObrasFinanceiro';
import { useReceitas } from '@/features/financeiro/hooks/useReceitas';
import { useDespesas } from '@/features/financeiro/hooks/useDespesas';
import { useParcelasEmAberto } from '@/features/financeiro/hooks/useParcelasEmAberto';
import { usePagamentoDespesa } from '@/features/financeiro/hooks/usePagamentoDespesa';
import PagarDespesaDialog from '@/features/financeiro/components/PagarDespesaDialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useParcelasRecebidas } from '@/features/financeiro/hooks/useParcelas';
import { useAnexosFinanceiro } from '@/features/financeiro/hooks/useAnexosFinanceiro';
import { useFinanceiroMutations } from '@/features/financeiro/hooks/useFinanceiroMutations';
import { resumoCaixa } from '@/features/financeiro/utils';
import { gerarRelatorioNotas } from '@/features/financeiro/relatorioNotas';
import { downloadAnexo } from '@/features/financeiro/anexoDownload';

import ResumoFinanceiro from '@/features/financeiro/components/ResumoFinanceiro';
import FiltrosFinanceiro from '@/features/financeiro/components/FiltrosFinanceiro';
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

export default function Financeiro() {
  const { role } = useAuth();
  const { podeCriar, podeEditar } = useAcoesModulo('financeiro');
  const isAdmin = role === 'admin';

  const [searchParams, setSearchParams] = useSearchParams();
  const [filterObra, setFilterObra] = useState('all');
  const [aba, setAba] = useState(() => (searchParams.get('aba') === 'receitas' ? 'receitas' : 'extrato'));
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
  const scope = { filterObra, obras, obrasReady };
  const receitasQuery = useReceitas(scope);
  const despesasQuery = useDespesas(scope);
  const recebidasQuery = useParcelasRecebidas(scope);
  const abertasQuery = useParcelasEmAberto(scope);
  const { anexos } = useAnexosFinanceiro();
  const m = useFinanceiroMutations();

  const { receitas } = receitasQuery;
  const { despesas } = despesasQuery;

  const caixa = resumoCaixa(recebidasQuery.parcelasRecebidas, despesas, abertasQuery.parcelasEmAberto);
  const carregando = obrasLoading || receitasQuery.isLoading || despesasQuery.isLoading || recebidasQuery.isLoading || abertasQuery.isLoading;
  const erro = receitasQuery.isError || despesasQuery.isError || recebidasQuery.isError || abertasQuery.isError;

  const recarregar = () => { receitasQuery.refetch(); despesasQuery.refetch(); recebidasQuery.refetch(); abertasQuery.refetch(); };

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <h1 className="text-2xl md:text-3xl font-display font-bold">Financeiro</h1>
        <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => gerarRelatorioNotas(anexos, receitas, despesas)}>
          <FileText className="h-4 w-4 mr-1" /> Relatório Notas Fiscais
        </Button>
      </div>

      <ResumoFinanceiro
        totalReceitas={caixa.recebido}
        totalDespesas={caixa.pago}
        saldo={caixa.saldo}
        aReceber={caixa.aReceber}
        aPagar={caixa.aPagar}
        loading={carregando}
      />

      <FiltrosFinanceiro obras={obras} value={filterObra} onChange={setFilterObra} />

      {erro ? (
        <ErroCarregamento onRetry={recarregar} />
      ) : (
        <Tabs value={aba} onValueChange={setAba}>
          <TabsList className="mb-6">
            <TabsTrigger value="extrato"><BarChart3 className="h-4 w-4 mr-1" />Extrato</TabsTrigger>
            <TabsTrigger value="receitas">Receitas ({receitas.length})</TabsTrigger>
            <TabsTrigger value="despesas">Despesas ({despesas.length})</TabsTrigger>
            <TabsTrigger value="notas">Notas Fiscais</TabsTrigger>
          </TabsList>

          <TabsContent value="extrato">
            {carregando ? (
              <TabelaSkeleton />
            ) : (
              <ExtratoFinanceiro
                parcelasRecebidas={recebidasQuery.parcelasRecebidas}
                despesas={despesas.map((d) => ({
                  id: d.id,
                  valor: Number(d.valor),
                  data: d.data,
                  status: d.status,
                  data_pagamento: d.data_pagamento,
                  descricao: d.descricao,
                  obra_nome: d.obras?.nome || '—',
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
              anexos={anexos}
              receitas={receitas}
              despesas={despesas}
              onExportar={() => gerarRelatorioNotas(anexos, receitas, despesas)}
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
