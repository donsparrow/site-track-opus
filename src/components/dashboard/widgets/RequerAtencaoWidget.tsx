import { ReactNode, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, CheckCircle2, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAlertasDispensados } from '@/hooks/useAlertasDispensados';
import { useNavigate } from 'react-router-dom';
import { useDashboardData, rotaParcelaFinanceiro } from '@/hooks/useDashboardData';
import SensitiveValue from '@/components/dashboard/SensitiveValue';

const fmt = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

type Severidade = 'alta' | 'media';

interface Alerta {
  id: string;
  severidade: Severidade;
  urgencia: number; // maior = mais urgente (dias de atraso)
  texto: ReactNode;
  meta: string;
  rota: string;
}

function diasAtraso(dataRef: string, hoje: string): number {
  const diff = new Date(hoje + 'T00:00:00').getTime() - new Date(dataRef + 'T00:00:00').getTime();
  return Math.max(1, Math.round(diff / 86400000));
}

const estaConcluida = (a: { status?: string; percentual?: number }) =>
  a.status === 'concluido' || a.status === 'concluida' || (a.percentual ?? 0) >= 100;

const obraConcluidaDeFato = (obraId: string, atividades: { obra_id: string; status?: string; percentual?: number }[]) => {
  const atvsDaObra = atividades.filter(a => a.obra_id === obraId);
  return atvsDaObra.length > 0 && atvsDaObra.every(a => estaConcluida(a));
};

function ultimoDiaUtil(hoje: Date): Date {
  const d = new Date(hoje);
  d.setDate(d.getDate() - 1);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return d;
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ddmm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;

export default function RequerAtencaoWidget() {
  const { obras, atividades, parcelasAtencao: parcelas, diarios, ferramentas, loading, avulsosLoading, avulsosError, refresh } = useDashboardData();
  const navigate = useNavigate();
  const { estaOculto, registro, adiar, dispensar, reativar, isLoading: ocultosLoading } = useAlertasDispensados();
  const [todosAberto, setTodosAberto] = useState(false);
  const [ocultosAberto, setOcultosAberto] = useState(false);

  if (loading || ocultosLoading) {
    return (
      <Card className="h-full shadow-sm">
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </CardContent>
      </Card>
    );
  }

  const hoje = iso(new Date());
  const alertas: Alerta[] = [];

  // Regra 1 — atividades em atraso
  atividades
    .filter(a => a.data_fim && a.data_fim < hoje && !estaConcluida(a))
    .forEach(a => {
      const obra = obras.find(o => o.id === a.obra_id);
      alertas.push({
        id: `atv-${a.id}-${a.data_fim}`,
        severidade: 'alta',
        urgencia: diasAtraso(a.data_fim!, hoje),
        texto: `${a.nome} — ${diasAtraso(a.data_fim!, hoje)} dias em atraso`,
        meta: obra?.nome || '',
        rota: '/cronograma',
      });
    });

  // Regra 2 — parcelas vencidas
  parcelas
    .filter(p => !p.data_recebimento && p.data_vencimento < hoje)
    .forEach(p => {
      alertas.push({
        id: `parc-${p.id}-${p.data_vencimento}`,
        severidade: 'alta',
        urgencia: diasAtraso(p.data_vencimento, hoje),
        texto: p.numero_parcela && p.total_parcelas
          ? <>Parcela {p.numero_parcela}/{p.total_parcelas} · <SensitiveValue>{fmt(p.valor)}</SensitiveValue> — vencida há {diasAtraso(p.data_vencimento, hoje)} dias</>
          : <>Parcela <SensitiveValue>{fmt(p.valor)}</SensitiveValue> — vencida há {diasAtraso(p.data_vencimento, hoje)} dias</>,
        meta: p.obra_nome || 'Financeiro',
        rota: rotaParcelaFinanceiro(p),
      });
    });

  // Regra 3 — diário não registrado no último dia útil
  const ultimoUtil = ultimoDiaUtil(new Date());
  const ultimoUtilIso = iso(ultimoUtil);
  obras
    .filter(o => o.status === 'andamento' && !obraConcluidaDeFato(o.id, atividades))
    .forEach(o => {
      const tem = diarios.some(d => d.obra_id === o.id && d.data === ultimoUtilIso);
      if (!tem) {
        alertas.push({
          id: `diario-${o.id}-${ultimoUtilIso}`,
          severidade: 'media',
          urgencia: 0,
          texto: `Diário não registrado (${ddmm(ultimoUtilIso)})`,
          meta: o.nome,
          rota: '/diario',
        });
      }
    });

  // Regra 4 — ferramentas em manutenção
  ferramentas
    .filter(f => f.status === 'manutencao')
    .forEach(f => {
      alertas.push({
        id: `fer-${f.id}`,
        severidade: 'media',
        urgencia: 0,
        texto: `${f.nome} #${f.numero_cadastro} em manutenção`,
        meta: 'Ferramentas',
        rota: '/ferramentas',
      });
    });

  alertas.sort((a, b) => {
    if (a.severidade !== b.severidade) return a.severidade === 'alta' ? -1 : 1;
    return b.urgencia - a.urgencia;
  });

  const ativos = alertas.filter(a => !estaOculto(a.id));
  const ocultos = alertas.filter(a => estaOculto(a.id));
  const visiveis = ativos.slice(0, 6);
  const restantes = ativos.length - visiveis.length;

  const renderLinha = (a: Alerta, aoNavegar?: () => void) => (
    <div key={a.id} className="group flex items-center gap-1 rounded hover:bg-muted/50 transition-colors">
      <button
        type="button"
        onClick={() => { aoNavegar?.(); navigate(a.rota); }}
        className="min-w-0 flex-1 flex items-center gap-2 py-2 pl-1 text-left cursor-pointer"
      >
        <span className={`h-2 w-2 rounded-full shrink-0 ${a.severidade === 'alta' ? 'bg-destructive' : 'bg-warning'}`} />
        <span className="text-sm truncate flex-1">{a.texto}</span>
        <span className="text-xs text-muted-foreground shrink-0 truncate max-w-[40%]">{a.meta}</span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Opções do alerta"
            onClick={(e) => e.stopPropagation()}
            className="h-7 w-7 shrink-0 text-muted-foreground md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 data-[state=open]:opacity-100"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onSelect={() => adiar(a.id, 1)}>Adiar até amanhã</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => adiar(a.id, 7)}>Adiar 7 dias</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => dispensar(a.id)}>Dispensar</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <Card className="h-full shadow-sm">
      <CardContent className="p-4 space-y-1">
        <div className="flex items-center justify-between gap-2 pb-1">
          <p className="text-xs text-muted-foreground">Requer Atenção</p>
          {ativos.length > 0 && (
            <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 bg-destructive/10 text-destructive">
              {ativos.length} alerta{ativos.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {avulsosError && (
          <div className="flex flex-wrap items-center gap-1.5 py-2 text-xs text-muted-foreground">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Não foi possível conferir os alertas administrativos.</span>
            <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={refresh}>Tentar novamente</button>
          </div>
        )}

        {ativos.length === 0 ? (
          <div className="flex items-center gap-2 text-success text-sm">
            <CheckCircle2 className="h-4 w-4" />
            Nenhuma pendência — tudo em dia
          </div>
        ) : (
          <div className="divide-y divide-border">
            {visiveis.map(a => renderLinha(a))}
            {restantes > 0 && (
              <button
                type="button"
                onClick={() => setTodosAberto(true)}
                className="block py-2 px-1 text-xs text-muted-foreground underline-offset-2 hover:underline hover:text-foreground"
              >
                +{restantes} outras
              </button>
            )}
          </div>
        )}

        {avulsosLoading && (
          <p className="pt-2 text-xs text-muted-foreground" role="status">Conferindo alertas administrativos…</p>
        )}

        {ocultos.length > 0 && (
          <button
            type="button"
            onClick={() => setOcultosAberto(true)}
            className="block pt-2 px-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline hover:text-foreground"
          >
            Ocultos ({ocultos.length})
          </button>
        )}
      </CardContent>

      {/* Não modal: o aviso com "Desfazer" precisa continuar clicável com a lista aberta. */}
      <Dialog open={todosAberto} onOpenChange={setTodosAberto} modal={false}>
        <DialogContent
          className="max-w-xl"
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement | null)?.closest?.('[data-sonner-toaster]')) e.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Requer Atenção — {ativos.length} alerta{ativos.length === 1 ? '' : 's'}</DialogTitle>
          </DialogHeader>
          {ativos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma pendência — tudo em dia</p>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
              {ativos.map(a => renderLinha(a, () => setTodosAberto(false)))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={ocultosAberto} onOpenChange={setOcultosAberto}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Alertas ocultos</DialogTitle>
          </DialogHeader>
          {ocultos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum alerta oculto.</p>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
              {ocultos.map(a => {
                const ate = registro(a.id)?.adiado_ate;
                return (
                  <div key={a.id} className="flex items-center gap-3 py-2.5 px-1">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm truncate">{a.texto}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {a.meta ? `${a.meta} · ` : ''}{ate ? `adiado até ${ddmm(ate)}` : 'dispensado'}
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="h-8 shrink-0" onClick={() => reativar(a.id)}>
                      Reativar
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
