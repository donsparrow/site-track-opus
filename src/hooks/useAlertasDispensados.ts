import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { hojeLocal } from '@/lib/dataLocal';
import { alertaOculto, somarDias, type AlertaDispensado } from '@/lib/alertasOcultos';

export const alertasDispensadosKey = (userId: string) => ['alertas-dispensados', userId] as const;

const ddmm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;

/** Alertas do Dashboard que o próprio usuário adiou ou dispensou. */
export function useAlertasDispensados() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? '';
  const key = alertasDispensadosKey(userId);
  const hoje = hojeLocal();

  const { data, isLoading } = useQuery({
    queryKey: key,
    enabled: !!userId,
    queryFn: async (): Promise<AlertaDispensado[]> => {
      const { data, error } = await supabase
        .from('alertas_dispensados')
        .select('alerta_chave, adiado_ate');
      if (error) throw error;
      return (data ?? []) as AlertaDispensado[];
    },
  });

  // Limpeza automática: apaga em segundo plano os adiamentos já vencidos do próprio usuário.
  const limpezaFeita = useRef<string | null>(null);
  useEffect(() => {
    if (!userId || !data || limpezaFeita.current === userId) return;
    limpezaFeita.current = userId;
    if (!data.some((r) => r.adiado_ate !== null && r.adiado_ate < hoje)) return;
    void supabase.from('alertas_dispensados').delete().eq('user_id', userId).lt('adiado_ate', hoje).then(() => undefined);
  }, [userId, data, hoje]);

  const registros = useMemo(() => {
    const mapa = new Map<string, AlertaDispensado>();
    (data ?? []).forEach((r) => mapa.set(r.alerta_chave, r));
    return mapa;
  }, [data]);

  const ocultos = useMemo(() => (data ?? []).filter((r) => alertaOculto(r, hoje)), [data, hoje]);

  const estaOculto = useCallback((chave: string) => alertaOculto(registros.get(chave), hoje), [registros, hoje]);

  const ocultar = useMutation({
    mutationFn: async ({ chave, adiadoAte }: { chave: string; adiadoAte: string | null }) => {
      const { error } = await supabase
        .from('alertas_dispensados')
        .upsert({ user_id: userId, alerta_chave: chave, adiado_ate: adiadoAte }, { onConflict: 'user_id,alerta_chave' });
      if (error) throw error;
    },
    onMutate: async ({ chave, adiadoAte }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const anterior = queryClient.getQueryData<AlertaDispensado[]>(key);
      queryClient.setQueryData<AlertaDispensado[]>(key, (atual = []) => [
        ...atual.filter((r) => r.alerta_chave !== chave),
        { alerta_chave: chave, adiado_ate: adiadoAte },
      ]);
      return { anterior };
    },
    onError: (_e, _v, ctx) => {
      queryClient.setQueryData(key, ctx?.anterior);
      toast.error('Não foi possível ocultar o alerta.');
    },
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: key }); },
  });

  const remover = useMutation({
    mutationFn: async (chave: string) => {
      const { error } = await supabase
        .from('alertas_dispensados')
        .delete()
        .eq('user_id', userId)
        .eq('alerta_chave', chave);
      if (error) throw error;
    },
    onMutate: async (chave) => {
      await queryClient.cancelQueries({ queryKey: key });
      const anterior = queryClient.getQueryData<AlertaDispensado[]>(key);
      queryClient.setQueryData<AlertaDispensado[]>(key, (atual = []) => atual.filter((r) => r.alerta_chave !== chave));
      return { anterior };
    },
    onError: (_e, _v, ctx) => {
      queryClient.setQueryData(key, ctx?.anterior);
      toast.error('Não foi possível reativar o alerta.');
    },
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: key }); },
  });

  const reativar = useCallback((chave: string) => {
    if (!userId) return;
    remover.mutate(chave);
  }, [userId, remover]);

  const adiar = useCallback((chave: string, dias: number) => {
    if (!userId) return;
    const adiadoAte = somarDias(hojeLocal(), dias);
    ocultar.mutate({ chave, adiadoAte });
    toast.success(`Alerta adiado até ${ddmm(adiadoAte)}`, {
      action: { label: 'Desfazer', onClick: () => reativar(chave) },
    });
  }, [userId, ocultar, reativar]);

  const dispensar = useCallback((chave: string) => {
    if (!userId) return;
    ocultar.mutate({ chave, adiadoAte: null });
    toast.success('Alerta dispensado', {
      action: { label: 'Desfazer', onClick: () => reativar(chave) },
    });
  }, [userId, ocultar, reativar]);

  return {
    isLoading: !!userId && isLoading,
    /** Registros ainda em vigor (dispensados ou adiados para depois de hoje). */
    ocultos,
    registro: (chave: string) => registros.get(chave),
    estaOculto,
    adiar,
    dispensar,
    reativar,
  };
}
