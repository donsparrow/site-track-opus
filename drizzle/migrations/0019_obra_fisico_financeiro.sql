CREATE TABLE public.obra_fisico_financeiro (
  obra_id uuid PRIMARY KEY REFERENCES public.obras(id) ON DELETE CASCADE,
  empresa_id uuid,
  valor_contrato numeric(14,2) NULL CHECK (valor_contrato IS NULL OR valor_contrato >= 0),
  exibir_cliente boolean NOT NULL DEFAULT false,
  observacao_tecnica text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.obra_aditivo_valores (
  aditivo_id uuid PRIMARY KEY REFERENCES public.obra_aditivos(id) ON DELETE CASCADE,
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE CASCADE,
  empresa_id uuid,
  valor numeric(14,2) NOT NULL CHECK (valor >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_obra_aditivo_valores_obra_id ON public.obra_aditivo_valores (obra_id);

CREATE TRIGGER set_empresa_id_obra_fisico_financeiro
  BEFORE INSERT ON public.obra_fisico_financeiro
  FOR EACH ROW EXECUTE FUNCTION public.set_empresa_id();
CREATE TRIGGER trg_updated_at_obra_fisico_financeiro
  BEFORE UPDATE ON public.obra_fisico_financeiro
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_empresa_id_obra_aditivo_valores
  BEFORE INSERT ON public.obra_aditivo_valores
  FOR EACH ROW EXECUTE FUNCTION public.set_empresa_id();
CREATE TRIGGER trg_updated_at_obra_aditivo_valores
  BEFORE UPDATE ON public.obra_aditivo_valores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.obra_fisico_financeiro ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obra_aditivo_valores ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.obra_fisico_financeiro FROM anon, public;
REVOKE ALL ON public.obra_aditivo_valores FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obra_fisico_financeiro TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obra_aditivo_valores TO authenticated;
GRANT ALL ON public.obra_fisico_financeiro TO service_role;
GRANT ALL ON public.obra_aditivo_valores TO service_role;

-- obra_fisico_financeiro
CREATE POLICY "Diretor e admin geral veem fisico financeiro"
  ON public.obra_fisico_financeiro FOR SELECT TO authenticated
  USING (
    (public.has_role((select auth.uid()), 'admin') AND empresa_id = public.get_user_empresa_id((select auth.uid())))
    OR public.has_role((select auth.uid()), 'super_admin')
  );

CREATE POLICY "Diretor e admin geral criam fisico financeiro"
  ON public.obra_fisico_financeiro FOR INSERT TO authenticated
  WITH CHECK (
    (public.has_role((select auth.uid()), 'admin')
      AND empresa_id = public.get_user_empresa_id((select auth.uid()))
      AND EXISTS (SELECT 1 FROM public.obras o
                  WHERE o.id = obra_fisico_financeiro.obra_id
                    AND o.empresa_id = obra_fisico_financeiro.empresa_id))
    OR public.has_role((select auth.uid()), 'super_admin')
  );

CREATE POLICY "Diretor e admin geral editam fisico financeiro"
  ON public.obra_fisico_financeiro FOR UPDATE TO authenticated
  USING (
    (public.has_role((select auth.uid()), 'admin') AND empresa_id = public.get_user_empresa_id((select auth.uid())))
    OR public.has_role((select auth.uid()), 'super_admin')
  )
  WITH CHECK (
    (public.has_role((select auth.uid()), 'admin')
      AND empresa_id = public.get_user_empresa_id((select auth.uid()))
      AND EXISTS (SELECT 1 FROM public.obras o
                  WHERE o.id = obra_fisico_financeiro.obra_id
                    AND o.empresa_id = obra_fisico_financeiro.empresa_id))
    OR public.has_role((select auth.uid()), 'super_admin')
  );

CREATE POLICY "Diretor e admin geral excluem fisico financeiro"
  ON public.obra_fisico_financeiro FOR DELETE TO authenticated
  USING (
    (public.has_role((select auth.uid()), 'admin') AND empresa_id = public.get_user_empresa_id((select auth.uid())))
    OR public.has_role((select auth.uid()), 'super_admin')
  );

-- obra_aditivo_valores
CREATE POLICY "Diretor e admin geral veem valores de aditivos"
  ON public.obra_aditivo_valores FOR SELECT TO authenticated
  USING (
    (public.has_role((select auth.uid()), 'admin') AND empresa_id = public.get_user_empresa_id((select auth.uid())))
    OR public.has_role((select auth.uid()), 'super_admin')
  );

CREATE POLICY "Diretor e admin geral criam valores de aditivos"
  ON public.obra_aditivo_valores FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.obra_aditivos a
            WHERE a.id = obra_aditivo_valores.aditivo_id
              AND a.obra_id = obra_aditivo_valores.obra_id)
    AND (
      (public.has_role((select auth.uid()), 'admin')
        AND empresa_id = public.get_user_empresa_id((select auth.uid()))
        AND EXISTS (SELECT 1 FROM public.obras o
                    WHERE o.id = obra_aditivo_valores.obra_id
                      AND o.empresa_id = obra_aditivo_valores.empresa_id))
      OR public.has_role((select auth.uid()), 'super_admin')
    )
  );

CREATE POLICY "Diretor e admin geral editam valores de aditivos"
  ON public.obra_aditivo_valores FOR UPDATE TO authenticated
  USING (
    (public.has_role((select auth.uid()), 'admin') AND empresa_id = public.get_user_empresa_id((select auth.uid())))
    OR public.has_role((select auth.uid()), 'super_admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.obra_aditivos a
            WHERE a.id = obra_aditivo_valores.aditivo_id
              AND a.obra_id = obra_aditivo_valores.obra_id)
    AND (
      (public.has_role((select auth.uid()), 'admin')
        AND empresa_id = public.get_user_empresa_id((select auth.uid()))
        AND EXISTS (SELECT 1 FROM public.obras o
                    WHERE o.id = obra_aditivo_valores.obra_id
                      AND o.empresa_id = obra_aditivo_valores.empresa_id))
      OR public.has_role((select auth.uid()), 'super_admin')
    )
  );

CREATE POLICY "Diretor e admin geral excluem valores de aditivos"
  ON public.obra_aditivo_valores FOR DELETE TO authenticated
  USING (
    (public.has_role((select auth.uid()), 'admin') AND empresa_id = public.get_user_empresa_id((select auth.uid())))
    OR public.has_role((select auth.uid()), 'super_admin')
  );

CREATE FUNCTION public.fisico_financeiro_obra(_obra_id uuid)
RETURNS TABLE(
  valor_contrato numeric,
  aditivos jsonb,
  total_pago numeric,
  parcelas_pagas integer,
  parcelas_total integer,
  total_lancado numeric,
  observacao_tecnica text,
  exibir_cliente boolean
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $function$
#variable_conflict use_column
DECLARE
  _uid uuid := auth.uid();
  _empresa uuid;
  _gestor boolean;
  _tem boolean;
  _valor_contrato numeric;
  _exibir boolean;
  _obs text;
BEGIN
  IF _uid IS NULL OR _obra_id IS NULL THEN
    RETURN;
  END IF;

  SELECT o.empresa_id INTO _empresa FROM public.obras o WHERE o.id = _obra_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  _gestor := public.has_role(_uid, 'super_admin')
    OR (public.has_role(_uid, 'admin')
        AND _empresa IS NOT NULL
        AND _empresa = public.get_user_empresa_id(_uid));

  SELECT f.valor_contrato, f.exibir_cliente, f.observacao_tecnica
    INTO _valor_contrato, _exibir, _obs
  FROM public.obra_fisico_financeiro f
  WHERE f.obra_id = _obra_id;
  _tem := FOUND;

  IF NOT _gestor THEN
    IF NOT (public.has_role(_uid, 'sindico') OR public.has_role(_uid, 'cliente')) THEN
      RETURN;
    END IF;
    IF NOT public.can_access_obra(_obra_id) THEN
      RETURN;
    END IF;
    IF NOT _tem OR coalesce(_exibir, false) = false THEN
      RETURN;
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    _valor_contrato,
    coalesce((
      SELECT jsonb_agg(jsonb_build_object('aditivo_id', v.aditivo_id, 'valor', v.valor) ORDER BY v.created_at, v.aditivo_id)
      FROM public.obra_aditivo_valores v
      WHERE v.obra_id = _obra_id
    ), '[]'::jsonb),
    coalesce(pg.pago, 0)::numeric,
    coalesce(pg.qtd_pagas, 0)::int,
    coalesce(pg.qtd_total, 0)::int,
    CASE WHEN _gestor THEN
      coalesce((SELECT sum(r.valor_total) FROM public.receitas r WHERE r.obra_id = _obra_id), 0)::numeric
    ELSE NULL::numeric END,
    _obs,
    coalesce(_exibir, false)
  FROM (
    SELECT
      sum(p.valor) FILTER (WHERE p.data_recebimento IS NOT NULL) AS pago,
      count(*) FILTER (WHERE p.data_recebimento IS NOT NULL) AS qtd_pagas,
      count(*) AS qtd_total
    FROM public.parcelas p
    JOIN public.receitas r ON r.id = p.receita_id
    WHERE r.obra_id = _obra_id
  ) pg;
END;
$function$;

REVOKE ALL ON FUNCTION public.fisico_financeiro_obra(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fisico_financeiro_obra(uuid) TO authenticated, service_role;