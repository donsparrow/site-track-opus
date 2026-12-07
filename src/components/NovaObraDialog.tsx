import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/lib/queryKeys';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { formatarDocumento, normalizarDocumento, validarDocumento } from '@/lib/documento';
import { contratoValido, normalizarContrato } from '@/lib/contrato';

function calcBizDays(start: string, end: string): number {
  const s = new Date(start + 'T00:00:00');
  const e = new Date(end + 'T00:00:00');
  let count = 0;
  const cur = new Date(s);
  while (cur <= e) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

export default function NovaObraDialog({ open, onOpenChange, onCreated }: Props) {
  const [nome, setNome] = useState('');
  const [endereco, setEndereco] = useState('');
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [docEditando, setDocEditando] = useState(false);
  const [numeroContrato, setNumeroContrato] = useState('');
  const [contratoEditando, setContratoEditando] = useState(false);
  const [contratoDuplicado, setContratoDuplicado] = useState<string | null>(null);
  const ultimoContrato = useRef('');
  const queryClient = useQueryClient();
  const [responsavel, setResponsavel] = useState('');
  const [creaCau, setCreaCau] = useState('');

  const [clienteId, setClienteId] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFimPrevista, setDataFimPrevista] = useState('');
  const [status, setStatus] = useState('planejamento');
  const [prazoContratual, setPrazoContratual] = useState(0);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();

  // Mesma queryKey da tela Clientes: reaproveita o cache compartilhado
  const { data: clientesData = [] } = useQuery({
    queryKey: queryKeys.clientesLista(user?.id ?? ''),
    enabled: open && !!user,
    staleTime: 0,
    queryFn: async () => {
      const { data } = await supabase.from('clientes').select('*').order('nome');
      return data || [];
    },
  });
  const clientes: { id: string; nome: string }[] = clientesData.map((c: any) => ({ id: c.id, nome: c.nome }));

  // Aviso opcional: procura outra obra com o mesmo número; resultado atrasado é descartado.
  const verificarContrato = async (valor: string) => {
    ultimoContrato.current = valor;
    if (!contratoValido(valor)) { setContratoDuplicado(null); return; }
    try {
      const nomeObra = await queryClient.fetchQuery({
        queryKey: ['obraContratoDuplicado', user?.id ?? '', valor, ''],
        staleTime: 0,
        queryFn: async () => {
          const { data, error } = await supabase.from('obras').select('id, nome').eq('numero_contrato', valor).limit(1);
          if (error) throw error;
          return data?.[0]?.nome ?? null;
        },
      });
      if (ultimoContrato.current === valor) setContratoDuplicado(nomeObra);
    } catch { /* o aviso não impede o cadastro */ }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    if (!nome || !endereco || !responsavel || !dataInicio || !dataFimPrevista) {
      toast.error('Preencha todos os campos obrigatórios.');
      setLoading(false);
      return;
    }
    const { error } = await supabase.from('obras').insert({
      nome,
      endereco,
      cpf_cnpj: normalizarDocumento(cpfCnpj) || null,
      numero_contrato: normalizarContrato(numeroContrato) || null,
      responsavel_tecnico: responsavel,
      crea_cau: creaCau || null,
      cliente_id: clienteId || null,
      data_inicio: dataInicio,
      data_fim_prevista: dataFimPrevista,
      prazo_contratual_dias: prazoContratual || 0,
      status,
    });
    setLoading(false);
    if (error) {
      toast.error('Erro ao criar obra: ' + error.message);
    } else {
      toast.success('Obra criada!');
      setNome(''); setEndereco(''); setCpfCnpj(''); setDocEditando(false);
      setNumeroContrato(''); setContratoEditando(false); setContratoDuplicado(null); ultimoContrato.current = '';
      setResponsavel(''); setCreaCau(''); setClienteId('');
      setDataInicio(''); setDataFimPrevista(''); setStatus('planejamento'); setPrazoContratual(0);
      onOpenChange(false);
      onCreated();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display">Nova Obra</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Nome da Obra *</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} required />
          </div>
          <div>
            <Label>Endereço</Label>
            <Input value={endereco} onChange={(e) => setEndereco(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="nova-obra-cpf-cnpj">CPF/CNPJ da obra</Label>
              <Input id="nova-obra-cpf-cnpj" value={cpfCnpj} onChange={(e) => setCpfCnpj(formatarDocumento(e.target.value))}
                onFocus={() => setDocEditando(true)} onBlur={() => setDocEditando(false)}
                placeholder="CNPJ do condomínio/empresa ou CPF" />
              {!docEditando && validarDocumento(cpfCnpj) === 'invalido' && (
                <p className="text-xs text-amber-600 mt-1">Dígito verificador não confere — confira o número.</p>
              )}
            </div>
            <div>
              <Label htmlFor="nova-obra-contrato">Nº do contrato</Label>
              <Input id="nova-obra-contrato" value={numeroContrato} placeholder="Ex.: 807/2026"
                onChange={(e) => { ultimoContrato.current = e.target.value; setContratoDuplicado(null); setNumeroContrato(e.target.value); }}
                onFocus={() => setContratoEditando(true)}
                onBlur={() => {
                  const valor = normalizarContrato(numeroContrato);
                  setContratoEditando(false);
                  setNumeroContrato(valor);
                  void verificarContrato(valor);
                }} />
              {!contratoEditando && numeroContrato.trim() !== '' && !contratoValido(numeroContrato) && (
                <p className="text-xs text-amber-600 mt-1">Formato esperado: número/ano (ex.: 807/2026).</p>
              )}
              {contratoDuplicado && (
                <p className="text-xs text-amber-600 mt-1">Contrato já usado na obra {contratoDuplicado}.</p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Responsável Técnico</Label>
              <Input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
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
            <Label>Cliente</Label>
            <Select value={clienteId} onValueChange={setClienteId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um cliente" />
              </SelectTrigger>
              <SelectContent>
                {clientes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>CREA/CAU</Label>
            <Input value={creaCau} onChange={(e) => setCreaCau(e.target.value)} placeholder="Ex: CREA-MG 123456/D" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Data de Início *</Label>
              <Input type="date" value={dataInicio} onChange={(e) => {
                setDataInicio(e.target.value);
                if (e.target.value && dataFimPrevista) {
                  setPrazoContratual(calcBizDays(e.target.value, dataFimPrevista));
                }
              }} required />
            </div>
            <div>
              <Label>Previsão de Término *</Label>
              <Input type="date" value={dataFimPrevista} onChange={(e) => {
                setDataFimPrevista(e.target.value);
                if (dataInicio && e.target.value) {
                  setPrazoContratual(calcBizDays(dataInicio, e.target.value));
                }
              }} required />
            </div>
          </div>
          <div>
            <Label>Prazo Contratual (dias úteis)</Label>
            <Input type="number" min={1} value={prazoContratual || ''} onChange={(e) => setPrazoContratual(parseInt(e.target.value) || 0)} />
            <p className="text-xs text-muted-foreground mt-1">Calculado automaticamente, mas pode ser ajustado.</p>
          </div>
          <Button type="submit" className="w-full bg-accent text-accent-foreground hover:bg-accent/90" disabled={loading}>
            {loading ? 'Criando...' : 'Criar Obra'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
