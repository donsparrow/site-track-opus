import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useObrasFiltered } from '@/hooks/useObrasFiltered';
import { usePermissions } from '@/hooks/usePermissions';
import { queryKeys } from '@/lib/queryKeys';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2, Search, Columns3, Copy, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatarDocumento, normalizarDocumento, validarDocumento } from '@/lib/documento';
import { formatarDataBR } from '@/lib/dataLocal';
import { chaveOrdemContrato, contratoValido, normalizarContrato } from '@/lib/contrato';
import { COLUNAS_OBRAS, useObrasColunas, type ColunaObraId } from '@/features/obras/useObrasColunas';
import { toast } from 'sonner';
import NovaObraDialog from '@/components/NovaObraDialog';
import { calcBusinessDays } from '@/lib/dias';
import { cronogramaKeys } from '@/features/cronograma/queryKeys';


type CampoOrdem = 'nome' | 'cliente' | 'contrato' | 'inicio' | 'termino' | 'prazo';
const ORDENAVEIS: Partial<Record<ColunaObraId, CampoOrdem>> = {
  cliente: 'cliente', contrato: 'contrato', inicio: 'inicio', termino: 'termino', prazo: 'prazo',
};
const valorOrdem = (o: any, campo: CampoOrdem): string | number | null => {
  switch (campo) {
    case 'nome': return o.nome || null;
    case 'cliente': return o.clientes?.nome || null;
    case 'inicio': return o.data_inicio || null;
    case 'termino': return o.data_fim_prevista || null;
    case 'contrato': return chaveOrdemContrato(o.numero_contrato ?? null);
    case 'prazo': return o.prazo_contratual_dias || null;
  }
};

const statusLabels: Record<string, string> = {
  planejamento: 'Planejamento',
  andamento: 'Em andamento',
  concluida: 'Concluída',
};

export default function Obras() {
  const { user, role, isSuperAdmin, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { filterObras, loading: obrasFilterLoading } = useObrasFiltered();
  const { pode } = usePermissions();
  const [novaObraOpen, setNovaObraOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editObra, setEditObra] = useState<any>(null);
  const [docEditando, setDocEditando] = useState(false);
  const [contratoEditando, setContratoEditando] = useState(false);
  const [contratoDuplicado, setContratoDuplicado] = useState<string | null>(null);
  const ultimoContrato = useRef('');
  const [loading, setLoading] = useState(false);

  const canManage = isSuperAdmin || isAdmin;
  const canCreate = pode('dashboard', 'criar') || canManage;
  const canView = true;

  const { data: obrasData } = useQuery({
    queryKey: queryKeys.obrasLista(user?.id ?? ''),
    enabled: !!user && !obrasFilterLoading,
    staleTime: 0,
    queryFn: async () => {
      const { data } = await supabase
        .from('obras')
        .select('*, clientes(nome)')
        .order('created_at', { ascending: false });
      return (data || []) as any[];
    },
  });
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const todasObras = filterObras(obrasData ?? []);
  const { visiveis, alternar, restaurarPadrao } = useObrasColunas();
  const [ordem, setOrdem] = useState<{ campo: CampoOrdem; dir: 'asc' | 'desc' } | null>(null);
  const alternarOrdem = (campo: CampoOrdem) => setOrdem(atual =>
    atual?.campo !== campo ? { campo, dir: 'asc' } : atual.dir === 'asc' ? { campo, dir: 'desc' } : null);
  const obras = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const doc = normalizarDocumento(busca);
    const textoContrato = busca.trim();
    const filtradas = todasObras.filter(o =>
      (filtroStatus === 'todos' || o.status === filtroStatus) &&
      (!q || (o.nome ?? '').toLowerCase().includes(q) || (o.clientes?.nome ?? '').toLowerCase().includes(q)
        || (doc.length >= 3 && (o.cpf_cnpj ?? '').includes(doc))
        || (o.numero_contrato ?? '').includes(textoContrato)));
    if (!ordem) return filtradas;
    const sinal = ordem.dir === 'asc' ? 1 : -1;
    return [...filtradas].sort((a, b) => {
      const va = valorOrdem(a, ordem.campo);
      const vb = valorOrdem(b, ordem.campo);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sinal;
      return String(va).localeCompare(String(vb), 'pt-BR') * sinal;
    });
  }, [todasObras, busca, filtroStatus, ordem]);
  const colunas = COLUNAS_OBRAS.filter(c => visiveis.includes(c.id));
  const copiarDocumento = (e: React.MouseEvent, valor: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(valor).then(
      () => toast.success('CPF/CNPJ copiado'),
      () => toast.error('Não foi possível copiar'),
    );
  };
  const celula = (id: ColunaObraId, obra: any) => {
    switch (id) {
      case 'cliente': return obra.clientes?.nome || '—';
      case 'cpf_cnpj': {
        const doc = formatarDocumento(obra.cpf_cnpj);
        if (!doc) return '—';
        return (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            {doc}
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label="Copiar CPF/CNPJ"
              onClick={(e) => copiarDocumento(e, doc)} onKeyDown={(e) => e.stopPropagation()}>
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </span>
        );
      }
      case 'contrato': return obra.numero_contrato || '—';
      case 'endereco': return obra.endereco || '—';
      case 'responsavel': return obra.responsavel_tecnico || '—';
      case 'crea_cau': return obra.crea_cau || '—';
      case 'inicio': return formatarDataBR(obra.data_inicio);
      case 'termino': return formatarDataBR(obra.data_fim_prevista);
      case 'prazo': return obra.prazo_contratual_dias || '—';
      case 'status': return <Badge variant="outline">{statusLabels[obra.status] || obra.status}</Badge>;
    }
  };
  const cabecalho = (rotulo: string, campo?: CampoOrdem) => {
    if (!campo) return rotulo;
    const ativa = ordem?.campo === campo ? ordem.dir : null;
    const Icone = ativa === 'asc' ? ArrowUp : ativa === 'desc' ? ArrowDown : ArrowUpDown;
    return (
      <button type="button" onClick={() => alternarOrdem(campo)}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {rotulo}
        <Icone className={`h-3.5 w-3.5 ${ativa ? '' : 'opacity-50'}`} />
      </button>
    );
  };
  const ariaSort = (campo?: CampoOrdem) =>
    campo && ordem?.campo === campo ? (ordem.dir === 'asc' ? 'ascending' : 'descending') : undefined;
  const vazioTexto = todasObras.length === 0 ? 'Nenhuma obra cadastrada' : 'Nenhuma obra encontrada';
  const abrirObra = (id: string) => navigate(`/obras/${id}`);
  const onKeyAbrir = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter' && e.target === e.currentTarget) abrirObra(id);
  };

  const { data: clientes = [] } = useQuery({
    queryKey: queryKeys.clientesLista(user?.id ?? ''),
    enabled: !!user,
    staleTime: 0,
    queryFn: async () => {
      const { data } = await supabase.from('clientes').select('*').order('nome');
      return data || [];
    },
  });

  const invalidateObras = (obraId?: string) => {
    void queryClient.invalidateQueries({ queryKey: ['obrasLista'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    if (obraId) void queryClient.invalidateQueries({ queryKey: ['obraDetalhe', obraId] });
    if (obraId) void queryClient.invalidateQueries({ queryKey: cronogramaKeys.obraPrazo(obraId) });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta obra?')) return;
    const { error } = await supabase.from('obras').delete().eq('id', id);
    if (error) toast.error(error.code === '23503'
      ? 'Esta obra tem receitas ou despesas no Financeiro e não pode ser excluída. Para tirá-la da lista, mude o status para Concluída.'
      : 'Erro ao excluir: ' + error.message);
    else { toast.success('Obra excluída!'); invalidateObras(id); }
  };

  const openEdit = (obra: any) => {
    setEditObra({
      ...obra,
      cpf_cnpj: formatarDocumento(obra.cpf_cnpj),
      prazo_contratual_dias: obra.prazo_contratual_dias || 0,
    });
    setDocEditando(false);
    setContratoEditando(false);
    setContratoDuplicado(null);
    ultimoContrato.current = obra.numero_contrato || '';
    setEditOpen(true);
  };

  // Aviso opcional: procura outra obra com o mesmo número; resultado atrasado é descartado.
  const verificarContrato = async (valor: string, obraId: string) => {
    ultimoContrato.current = valor;
    if (!contratoValido(valor)) { setContratoDuplicado(null); return; }
    try {
      const nomeObra = await queryClient.fetchQuery({
        queryKey: ['obraContratoDuplicado', user?.id ?? '', valor, obraId],
        staleTime: 0,
        queryFn: async () => {
          const { data, error } = await supabase.from('obras').select('id, nome')
            .eq('numero_contrato', valor).neq('id', obraId).limit(1);
          if (error) throw error;
          return data?.[0]?.nome ?? null;
        },
      });
      if (ultimoContrato.current === valor) setContratoDuplicado(nomeObra);
    } catch { /* o aviso não impede o salvamento */ }
  };

  const handleEditSave = async () => {
    if (!editObra) return;
    setLoading(true);
    const { error } = await supabase.from('obras').update({
      nome: editObra.nome,
      endereco: editObra.endereco || null,
      cpf_cnpj: normalizarDocumento(editObra.cpf_cnpj || '') || null,
      numero_contrato: normalizarContrato(editObra.numero_contrato || '') || null,
      responsavel_tecnico: editObra.responsavel_tecnico || null,
      crea_cau: editObra.crea_cau || null,
      cliente_id: editObra.cliente_id || null,
      data_inicio: editObra.data_inicio || null,
      data_fim_prevista: editObra.data_fim_prevista || null,
      prazo_contratual_dias: editObra.prazo_contratual_dias || 0,
      data_inicio_prazo: editObra.data_inicio_prazo || null,
      data_inicio_prazo_motivo: editObra.data_inicio_prazo ? ((editObra.data_inicio_prazo_motivo || '').trim() || null) : null,
      status: editObra.status,
      ...(canManage ? { exibir_pagamentos_cliente: !!editObra.exibir_pagamentos_cliente } : {}),
    }).eq('id', editObra.id);
    setLoading(false);
    if (error) toast.error('Erro ao salvar: ' + error.message);
    else { toast.success('Obra atualizada!'); setEditOpen(false); invalidateObras(editObra.id); }
  };

  const handleEditDateChange = (field: 'data_inicio' | 'data_fim_prevista', value: string) => {
    const updated = { ...editObra, [field]: value };
    if (updated.data_inicio && updated.data_fim_prevista) {
      updated.prazo_contratual_dias = calcBusinessDays(updated.data_inicio, updated.data_fim_prevista);
    }
    setEditObra(updated);
  };

  const renderActions = (obra: (typeof obras)[number]) => (
    <div className="flex gap-2" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                        <Button size="sm" variant="outline" className="min-h-10 min-w-10 lg:min-h-9 lg:min-w-9" aria-label="Editar obra" onClick={() => openEdit(obra)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button size="sm" variant="destructive" className="min-h-10 min-w-10 lg:min-h-9 lg:min-w-9" aria-label="Excluir obra" onClick={() => handleDelete(obra.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl md:text-3xl font-display font-bold">Obras</h1>
        {canCreate && (
          <Button onClick={() => setNovaObraOpen(true)} className="w-full sm:w-auto bg-accent text-accent-foreground hover:bg-accent/90">
            <Plus className="h-4 w-4 mr-2" /> Nova Obra
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por obra, cliente, CPF/CNPJ ou contrato" className="min-h-10 pl-9" aria-label="Buscar obras" />
        </div>
        <Select value={filtroStatus} onValueChange={setFiltroStatus}>
          <SelectTrigger className="min-h-10 sm:w-52" aria-label="Filtrar por status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {Object.entries(statusLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="min-h-10">
              <Columns3 className="h-4 w-4 mr-2" /> Colunas
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {COLUNAS_OBRAS.map(c => (
              <DropdownMenuCheckboxItem key={c.id} checked={visiveis.includes(c.id)}
                onCheckedChange={() => alternar(c.id)} onSelect={(e) => e.preventDefault()}>
                {c.rotulo}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => restaurarPadrao()}>Restaurar padrão</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block overflow-x-auto">
<Table>
            <TableHeader>
              <TableRow>
                <TableHead aria-sort={ariaSort('nome')}>{cabecalho('Nome', 'nome')}</TableHead>
                {colunas.map(c => (
                  <TableHead key={c.id} aria-sort={ariaSort(ORDENAVEIS[c.id])}>{cabecalho(c.rotulo, ORDENAVEIS[c.id])}</TableHead>
                ))}
                {canManage && <TableHead>Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {obras.length === 0 && (
                <TableRow><TableCell colSpan={1 + colunas.length + (canManage ? 1 : 0)} className="text-center text-muted-foreground py-8">{vazioTexto}</TableCell></TableRow>
              )}
              {obras.map(obra => (
                <TableRow key={obra.id} tabIndex={0} role="link" aria-label={`Abrir obra ${obra.nome}`}
                  className="cursor-pointer hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => abrirObra(obra.id)} onKeyDown={(e) => onKeyAbrir(e, obra.id)}>
                  <TableCell className="font-medium">{obra.nome}</TableCell>
                  {colunas.map(c => <TableCell key={c.id}>{celula(c.id, obra)}</TableCell>)}
                  {canManage && (
                    <TableCell>
                      {renderActions(obra)}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
</div>
<div className="md:hidden space-y-3 p-3">
 {obras.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{vazioTexto}</p>}
 {obras.map((obra) => (
 <Card key={obra.id} tabIndex={0} role="link" aria-label={`Abrir obra ${obra.nome}`}
   className="cursor-pointer transition hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
   onClick={() => abrirObra(obra.id)} onKeyDown={(e) => onKeyAbrir(e, obra.id)}><CardContent className="p-4 space-y-3">
 <h3 className="font-semibold break-words">{obra.nome}</h3>
 <div className="space-y-1 text-sm break-words">
   {colunas.map(c => c.id === 'status'
     ? <div key={c.id}>{celula(c.id, obra)}</div>
     : <div key={c.id} className="flex flex-wrap items-center gap-x-1"><span>{c.rotulo}:</span> {celula(c.id, obra)}</div>)}
 </div>
 {canManage && renderActions(obra)}
 </CardContent></Card>
 ))}
 </div>
        </CardContent>
      </Card>

      <NovaObraDialog open={novaObraOpen} onOpenChange={setNovaObraOpen} onCreated={() => invalidateObras()} />

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Editar Obra</DialogTitle>
          </DialogHeader>
          {editObra && (
            <div className="space-y-4">
              <div>
                <Label>Nome da Obra *</Label>
                <Input value={editObra.nome} onChange={e => setEditObra({ ...editObra, nome: e.target.value })} required />
              </div>
              <div>
                <Label>Endereço *</Label>
                <Input value={editObra.endereco || ''} onChange={e => setEditObra({ ...editObra, endereco: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="editar-obra-cpf-cnpj">CPF/CNPJ da obra</Label>
                  <Input id="editar-obra-cpf-cnpj" value={editObra.cpf_cnpj || ''}
                    onChange={e => setEditObra({ ...editObra, cpf_cnpj: formatarDocumento(e.target.value) })}
                    onFocus={() => setDocEditando(true)} onBlur={() => setDocEditando(false)}
                    placeholder="CNPJ do condomínio/empresa ou CPF" />
                  {!docEditando && validarDocumento(editObra.cpf_cnpj || '') === 'invalido' && (
                    <p className="text-xs text-amber-600 mt-1">Dígito verificador não confere — confira o número.</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="editar-obra-contrato">Nº do contrato</Label>
                  <Input id="editar-obra-contrato" value={editObra.numero_contrato || ''} placeholder="Ex.: 807/2026"
                    onChange={e => { ultimoContrato.current = e.target.value; setContratoDuplicado(null); setEditObra({ ...editObra, numero_contrato: e.target.value }); }}
                    onFocus={() => setContratoEditando(true)}
                    onBlur={() => {
                      const valor = normalizarContrato(editObra.numero_contrato || '');
                      setContratoEditando(false);
                      setEditObra({ ...editObra, numero_contrato: valor });
                      void verificarContrato(valor, editObra.id);
                    }} />
                  {!contratoEditando && (editObra.numero_contrato || '').trim() !== '' && !contratoValido((editObra.numero_contrato || '')) && (
                    <p className="text-xs text-amber-600 mt-1">Formato esperado: número/ano (ex.: 807/2026).</p>
                  )}
                  {contratoDuplicado && (
                    <p className="text-xs text-amber-600 mt-1">Contrato já usado na obra {contratoDuplicado}.</p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Responsável Técnico *</Label>
                  <Input value={editObra.responsavel_tecnico || ''} onChange={e => setEditObra({ ...editObra, responsavel_tecnico: e.target.value })} />
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={editObra.status} onValueChange={v => setEditObra({ ...editObra, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planejamento">Planejamento</SelectItem>
                      <SelectItem value="andamento">Em andamento</SelectItem>
                      <SelectItem value="concluida">Concluída</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>CREA/CAU</Label>
                <Input value={editObra.crea_cau || ''} onChange={e => setEditObra({ ...editObra, crea_cau: e.target.value })} placeholder="Ex: CREA-MG 123456/D" />
              </div>
              <div>
                <Label>Cliente</Label>
                <Select value={editObra.cliente_id || ''} onValueChange={v => setEditObra({ ...editObra, cliente_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {clientes.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Data de Início *</Label>
                  <Input type="date" value={editObra.data_inicio || ''} onChange={e => handleEditDateChange('data_inicio', e.target.value)} />
                </div>
                <div>
                  <Label>Data de Término *</Label>
                  <Input type="date" value={editObra.data_fim_prevista || ''} onChange={e => handleEditDateChange('data_fim_prevista', e.target.value)} />
                </div>
              </div>
              <div>
                <Label>Prazo Contratual (dias úteis)</Label>
                <Input
                  type="number"
                  min={1}
                  value={editObra.prazo_contratual_dias || ''}
                  onChange={e => setEditObra({ ...editObra, prazo_contratual_dias: parseInt(e.target.value) || 0 })}
                />
                <p className="text-xs text-muted-foreground mt-1">Calculado automaticamente pelas datas, mas pode ser ajustado manualmente.</p>
              </div>
              <div>
                <Label htmlFor="editar-obra-inicio-prazo">Início da contagem do prazo (opcional)</Label>
                <Input
                  id="editar-obra-inicio-prazo"
                  type="date"
                  value={editObra.data_inicio_prazo || ''}
                  onChange={e => setEditObra({ ...editObra, data_inicio_prazo: e.target.value })}
                />
                <p className="text-xs text-muted-foreground mt-1">Use quando houver serviços preliminares antes do início efetivo. Em branco, o prazo conta a partir do primeiro diário.</p>
              </div>
              {editObra.data_inicio_prazo && (
                <div>
                  <Label htmlFor="editar-obra-inicio-prazo-motivo">Motivo da diferença de início (visível ao cliente)</Label>
                  <Textarea
                    id="editar-obra-inicio-prazo-motivo"
                    rows={3}
                    maxLength={300}
                    value={editObra.data_inicio_prazo_motivo || ''}
                    onChange={e => setEditObra({ ...editObra, data_inicio_prazo_motivo: e.target.value })}
                    placeholder="Ex.: Serviços preliminares executados por empresa contratada diretamente pelo condomínio, sob fiscalização da J&A."
                  />
                </div>
              )}
              {canManage && (
                <div className="flex items-start justify-between gap-4 rounded-md border p-3">
                  <div>
                    <Label htmlFor="exibir-pagamentos">Exibir pagamentos ao cliente</Label>
                    <p className="text-xs text-muted-foreground mt-1">Síndico e cliente verão as parcelas desta obra (pagas, a vencer e vencidas)</p>
                  </div>
                  <Switch id="exibir-pagamentos" checked={!!editObra.exibir_pagamentos_cliente}
                    onCheckedChange={(v) => setEditObra({ ...editObra, exibir_pagamentos_cliente: v })} />
                </div>
              )}
              <Button onClick={handleEditSave} className="w-full bg-accent text-accent-foreground hover:bg-accent/90" disabled={loading}>
                {loading ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
