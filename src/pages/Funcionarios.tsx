import { useAcoesModulo } from '@/hooks/useAcoesModulo';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CalendarClock } from 'lucide-react';
import CadastroTab from '@/features/funcionarios/components/CadastroTab';
import PontoTab from '@/features/funcionarios/components/PontoTab';
import LancamentosTab from '@/features/funcionarios/components/LancamentosTab';
import FechamentosTab from '@/features/funcionarios/components/FechamentosTab';
import { useFuncionarios, useFuncionariosMutations, useObrasFuncionarios } from '@/features/funcionarios/hooks/useFuncionarios';
import { usePonto, usePontoMutations } from '@/features/funcionarios/hooks/usePonto';
import { useLancamentos, useLancamentosMutations } from '@/features/funcionarios/hooks/useLancamentos';
import { AVISO_FECHAMENTO_LEGADO, useFechamentos, useFechamentosMutations } from '@/features/funcionarios/hooks/useFechamentos';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { diasDoCiclo, offsetCicloAtual, toISODate } from '@/features/funcionarios/utils';

export default function Funcionarios() {
  const { isAdmin, empresaId } = useAuth();
  const { podeCriar, podeEditar, podeExcluir } = useAcoesModulo('funcionarios');
  const canEdit = podeEditar;
  const qc = useQueryClient();
  const hoje = new Date();
  const hojeISO = toISODate(hoje);

  const { data: ancora, isLoading: ancoraLoading } = useQuery({
    queryKey: ['funcionarios', 'config-ciclo', empresaId],
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from('configuracoes_empresa')
        .select('ponto_ciclo_ancora')
        .eq('empresa_id', empresaId as string)
        .maybeSingle();
      if (error) throw error;
      return (data?.ponto_ciclo_ancora as string | null) ?? null;
    },
    enabled: !!empresaId,
  });

  const salvarAncora = useMutation({
    mutationFn: async (ancoraISO: string) => {
      const { error } = await supabase
        .from('configuracoes_empresa')
        .update({ ponto_ciclo_ancora: ancoraISO })
        .eq('empresa_id', empresaId as string);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Ciclo de pagamento atualizado');
      qc.invalidateQueries({ queryKey: ['funcionarios', 'config-ciclo'] });
    },
    onError: (e) => toast.error(`Erro ao salvar: ${e instanceof Error ? e.message : 'desconhecido'}`),
  });

  const [cicloOffset, setCicloOffset] = useState(0);
  const [ancoraIniciada, setAncoraIniciada] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupDraft, setSetupDraft] = useState(hojeISO);

  useEffect(() => {
    if (ancora && !ancoraIniciada) {
      setCicloOffset(offsetCicloAtual(ancora, hojeISO));
      setAncoraIniciada(true);
    }
  }, [ancora, ancoraIniciada, hojeISO]);

  const dias = useMemo(
    () => (ancora ? diasDoCiclo(ancora, cicloOffset) : []),
    [ancora, cicloOffset],
  );
  const periodoInicio = dias[0] ?? hojeISO;
  const periodoFim = dias[dias.length - 1] ?? hojeISO;


  const [filtroFuncionario, setFiltroFuncionario] = useState<string | null>(null);
  const [lancInicio, setLancInicio] = useState(periodoInicio);
  const [lancFim, setLancFim] = useState(periodoFim);

  const { funcionarios, isLoading } = useFuncionarios();
  const { obras } = useObrasFuncionarios();
  const funcMutations = useFuncionariosMutations();

  const { registros, isLoading: pontoLoading } = usePonto(periodoInicio, periodoFim);
  const { salvarPonto, limparPonto } = usePontoMutations(periodoInicio, periodoFim);

  const { lancamentos, isLoading: lancLoading } = useLancamentos(filtroFuncionario, lancInicio, lancFim);
  const lancMutations = useLancamentosMutations();

  const [fechFuncionario, setFechFuncionario] = useState<string | null>(null);
  const { lancamentos: lancFechamento } = useLancamentos(fechFuncionario, periodoInicio, periodoFim);
  const { fechamentos, isLoading: fechLoading } = useFechamentos(fechFuncionario);
  const fechMutations = useFechamentosMutations();

  const semAncora = !ancoraLoading && !ancora;


  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Funcionários</h1>
        <p className="text-muted-foreground mt-1">Cadastro, controle de presença e lançamentos da equipe</p>
      </div>

      <Tabs defaultValue="cadastro">
        <TabsList>
          <TabsTrigger value="cadastro">Cadastro</TabsTrigger>
          <TabsTrigger value="ponto">Ponto</TabsTrigger>
          <TabsTrigger value="lancamentos">Lançamentos</TabsTrigger>
          <TabsTrigger value="fechamentos">Fechamentos</TabsTrigger>
        </TabsList>

        <TabsContent value="cadastro" className="mt-4">
          <CadastroTab
            funcionarios={funcionarios}
            obras={obras}
            isLoading={isLoading}
            canEdit={podeEditar}
            canCreate={podeCriar}
            canDelete={podeExcluir}
            saving={funcMutations.salvar.isPending}
            onSave={(editId, values) => funcMutations.salvar.mutate({ editId, values })}
            onAfastar={(id, data) => funcMutations.afastar.mutate({ id, data })}
            onReativar={(id, obraId, obraTexto) =>
              funcMutations.reativar.mutate({ id, obra_atual_id: obraId, obra_atual_texto: obraTexto })
            }
            onDelete={(id) => funcMutations.excluir.mutate(id)}
          />
        </TabsContent>

        <TabsContent value="ponto" className="mt-4">
          {semAncora ? (
            <Card>
              <CardContent className="p-8 flex flex-col items-center gap-3 text-center">
                <CalendarClock className="h-8 w-8 text-muted-foreground" />
                <p className="font-semibold">Configure a data de início do seu ciclo de pagamento</p>
                <p className="text-sm text-muted-foreground max-w-md">
                  O ponto usa ciclos fixos de 15 dias a partir dessa data-âncora.
                </p>
                <Button onClick={() => { setSetupDraft(hojeISO); setSetupOpen(true); }} disabled={!isAdmin}>
                  Configurar ciclo
                </Button>
                {!isAdmin && <p className="text-xs text-muted-foreground">Peça a um administrador para configurar.</p>}
              </CardContent>
            </Card>
          ) : (
          <PontoTab
            funcionarios={funcionarios}
            obras={obras}
            registros={registros}
            dias={dias}
            isLoading={isLoading || pontoLoading || ancoraLoading}
            canEdit={canEdit}
            saving={salvarPonto.isPending}
            isAdmin={isAdmin}
            ancora={ancora ?? null}
            savingAncora={salvarAncora.isPending}
            onAnterior={() => setCicloOffset((o) => o - 1)}
            onProxima={() => setCicloOffset((o) => o + 1)}
            onHoje={() => ancora && setCicloOffset(offsetCicloAtual(ancora, hojeISO))}
            onSalvarAncora={(iso) => salvarAncora.mutate(iso, { onSuccess: () => setCicloOffset(offsetCicloAtual(iso, hojeISO)) })}

            onSalvar={(funcionarioId, data, registroId, payload) =>
              salvarPonto.mutate({
                funcionarioId,
                data,
                registroId,
                status: payload.status,
                motivo: payload.motivo,
                obraId: payload.obraId,
                obraTexto: payload.obraTexto,
                observacao: payload.observacao,
                atualizarObraAtual: funcionarios.find((f) => f.id === funcionarioId)?.ativo === true,
              })
            }
            onLimpar={(id) => limparPonto.mutate(id)}
          />
          )}
        </TabsContent>


        <TabsContent value="lancamentos" className="mt-4">
          <LancamentosTab
            funcionarios={funcionarios}
            lancamentos={lancamentos}
            isLoading={lancLoading}
            canEdit={podeCriar}
            canDelete={podeExcluir}
            saving={lancMutations.salvar.isPending}
            filtroFuncionario={filtroFuncionario}
            inicio={lancInicio}
            fim={lancFim}
            onChangeFiltro={setFiltroFuncionario}
            onChangePeriodo={(i, f) => { setLancInicio(i); setLancFim(f); }}
            onSave={(values) => lancMutations.salvar.mutate({ editId: null, values })}
            onDelete={(id) => lancMutations.excluir.mutate(id)}
          />
        </TabsContent>
        <TabsContent value="fechamentos" className="mt-4">
          <FechamentosTab
            funcionarios={funcionarios}
            obras={obras}
            registros={registros}
            lancamentos={lancFechamento}
            dias={dias}
            fechamentos={fechamentos}
            isLoading={fechLoading}
            canEdit={canEdit}
            isAdmin={isAdmin}
            saving={fechMutations.fechar.isPending}
            funcionarioId={fechFuncionario}
            onChangeFuncionario={setFechFuncionario}
            onAnterior={() => setCicloOffset((o) => o - 1)}
            onProxima={() => setCicloOffset((o) => o + 1)}
            onHoje={() => ancora && setCicloOffset(offsetCicloAtual(ancora, hojeISO))}
            onFechar={(input) => fechMutations.fechar.mutate(input)}
            onReabrir={(id) => fechMutations.reabrir.mutate(id)}
          />
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!fechMutations.confirmacaoLegada} onOpenChange={open => { if (!open && !fechMutations.reabrir.isPending) fechMutations.cancelarReabertura(); }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Reabrir fechamento antigo</AlertDialogTitle><AlertDialogDescription>{AVISO_FECHAMENTO_LEGADO}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel disabled={fechMutations.reabrir.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={fechMutations.reabrir.isPending} onClick={e => {
              e.preventDefault();
              if (fechMutations.confirmacaoLegada) fechMutations.reabrir.mutate({ id: fechMutations.confirmacaoLegada, confirmado: true });
            }}>Confirmar reabertura</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Ciclo de pagamento</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="setup-ancora">Data de início do ciclo</Label>
            <Input id="setup-ancora" type="date" value={setupDraft} onChange={(e) => setSetupDraft(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              Mudar essa data desloca todos os ciclos futuros; fechamentos já feitos não são afetados.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSetupOpen(false)}>Cancelar</Button>
            <Button
              disabled={!setupDraft || salvarAncora.isPending}
              onClick={() => {
                salvarAncora.mutate(setupDraft, {
                  onSuccess: () => { setCicloOffset(offsetCicloAtual(setupDraft, hojeISO)); setAncoraIniciada(true); },
                });
                setSetupOpen(false);
              }}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>

  );
}
