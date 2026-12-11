import { useState, type ReactNode } from 'react';
import { Settings2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import SensitiveValue from '@/components/dashboard/SensitiveValue';
import { formatarBRL } from '../moeda';
import { useFisicoFinanceiro } from '../hooks/useFisicoFinanceiro';
import ConfigurarFisicoFinanceiroDialog from './ConfigurarFisicoFinanceiroDialog';

interface Props { obraId: string; modo: 'diretor' | 'cliente' }

const hojeBR = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};
const largura = (parte: number, total: number) => `${total > 0 ? Math.min(100, Math.max(0, (parte / total) * 100)) : 0}%`;

export default function ExecutadoPagoCard({ obraId, modo }: Props) {
  const diretor = modo === 'diretor';
  const { data, isLoading, isError } = useFisicoFinanceiro(obraId);
  const [configurar, setConfigurar] = useState(false);

  // Cliente: sem liberação (ou enquanto carrega / em erro) não aparece nada.
  if (!diretor && !data) return null;
  if (diretor && !isLoading && !isError && !data) return null;

  const V = ({ children }: { children: ReactNode }) => (diretor ? <SensitiveValue>{children}</SensitiveValue> : <>{children}</>);
  const c = data?.calc;
  const temContrato = !!data && data.valorContrato != null;
  // A soma dos segmentos nunca passa de 100% da barra.
  const escala = c ? Math.max(c.totalObra, c.executadoTotal, c.totalPago) : 0;
  const naoLancado = c && data?.totalLancado != null ? Math.max(0, c.totalObra - data.totalLancado) : 0;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 space-y-0 pb-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <CardTitle className="font-display text-base">Executado × pago</CardTitle>
          <p className="text-xs text-muted-foreground">Posição em {hojeBR()}</p>
        </div>
        {diretor && data && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={data.exibirCliente ? 'default' : 'secondary'}>{data.exibirCliente ? 'Visível ao cliente' : 'Oculto do cliente'}</Badge>
            <Button type="button" variant="outline" size="sm" onClick={() => setConfigurar(true)}><Settings2 className="mr-1 h-4 w-4" />Configurar</Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-2"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /></div>
        ) : isError || !data || !c ? (
          <p className="text-sm text-muted-foreground">Não foi possível carregar esta seção agora.</p>
        ) : !temContrato ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">Informe o valor do contrato para ver o comparativo</p>
            {diretor && <Button type="button" size="sm" onClick={() => setConfigurar(true)}>Configurar</Button>}
          </div>
        ) : (
          <>
            <div>
              <p className="text-lg font-display font-bold text-foreground">
                {c.diferenca > 0 ? <>Executado <V>{formatarBRL(c.diferenca)}</V> acima do pago</>
                  : c.diferenca < 0 ? <>Pago <V>{formatarBRL(-c.diferenca)}</V> acima do executado</>
                  : 'Executado e pago equivalentes'}
              </p>
              <p className="text-sm text-muted-foreground">Total com aditivos <V>{formatarBRL(c.totalObra)}</V></p>
            </div>

            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">Executado</span>
                <span className="font-semibold"><V>{formatarBRL(c.executadoTotal)}</V></span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`Executado: ${c.percentualExecutado}% do total com aditivos`}>
                <div className="h-full bg-muted-foreground/60" style={{ width: largura(c.executadoContrato, escala) }} />
                <div className="h-full bg-primary" style={{ width: largura(c.executadoAditivos, escala) }} />
              </div>
              <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted-foreground/60" />Contrato {c.progressoContrato}% · <V>{formatarBRL(c.executadoContrato)}</V></span>
                {c.porAditivo.length > 0 && (
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />Aditivos · <V>{formatarBRL(c.executadoAditivos)}</V></span>
                )}
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">Pago</span>
                <span className="font-semibold"><V>{formatarBRL(c.totalPago)}</V></span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`Pago: ${c.percentualPago}% do total com aditivos`}>
                <div className="h-full bg-success" style={{ width: largura(c.totalPago, escala) }} />
              </div>
              <p className="text-xs text-muted-foreground">{data.parcelasPagas} de {data.parcelasTotal} parcelas pagas</p>
            </div>

            {data.observacaoTecnica && (
              <div className="whitespace-pre-wrap break-words rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-foreground">{data.observacaoTecnica}</div>
            )}

            {diretor && (
              <>
                <dl className="grid grid-cols-2 gap-3 border-t pt-4 text-sm lg:grid-cols-4">
                  {[
                    { rotulo: 'Contrato + aditivos', valor: c.totalObra },
                    { rotulo: 'Lançado no Financeiro', valor: data.totalLancado ?? 0 },
                    { rotulo: 'Recebido', valor: c.totalPago },
                    { rotulo: 'Ainda não lançado', valor: naoLancado },
                  ].map((i) => (
                    <div key={i.rotulo} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{i.rotulo}</dt>
                      <dd className="font-semibold"><V>{formatarBRL(i.valor)}</V></dd>
                    </div>
                  ))}
                </dl>
                {((data.totalLancado ?? 0) > c.totalObra || c.aditivosSemValor.length > 0 || c.atividadesSemVinculo > 0) && (
                  <ul className="space-y-1 text-xs text-warning">
                    {(data.totalLancado ?? 0) > c.totalObra && <li>Lançado no Financeiro acima do contrato + aditivos</li>}
                    {c.aditivosSemValor.map((a) => <li key={a.id} className="break-words">Aditivo sem valor informado: {a.descricao}</li>)}
                    {c.atividadesSemVinculo > 0 && <li>Há atividades de aditivo sem vínculo; não entram no executado</li>}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </CardContent>
      {diretor && data && <ConfigurarFisicoFinanceiroDialog obraId={obraId} dados={data} open={configurar} onOpenChange={setConfigurar} />}
    </Card>
  );
}
