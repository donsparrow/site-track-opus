CREATE OR REPLACE FUNCTION public.financeiro_fluxo_caixa(_inicio date, _fim date, _centro text, _previstos boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE _empresa uuid; _obra uuid; _hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date; _resultado jsonb;
BEGIN
  IF NOT (coalesce(public.has_role((select auth.uid()), 'admin'),false) OR coalesce(public.has_role((select auth.uid()), 'super_admin'),false)) THEN
    RAISE EXCEPTION 'Sem permissão para o Financeiro.';
  END IF;
  _empresa := public.get_user_empresa_id((select auth.uid()));
  IF _empresa IS NULL THEN RAISE EXCEPTION 'Usuário sem empresa vinculada.'; END IF;
  IF _centro IS NULL THEN RAISE EXCEPTION 'Centro financeiro inválido.'; END IF;
  IF _centro NOT IN ('todos','administrativo') THEN
    BEGIN _obra := _centro::uuid; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'Centro financeiro inválido.'; END;
  END IF;
  IF _inicio IS NULL OR _fim IS NULL OR _inicio>_fim THEN RAISE EXCEPTION 'Período financeiro inválido.'; END IF;
  WITH p AS MATERIALIZED (
    SELECT p.id,p.valor,p.data_recebimento,p.data_vencimento,p.numero_parcela,r.numero_parcelas,r.descricao,r.obra_id,
      CASE WHEN r.obra_id IS NULL THEN 'J&A Administrativo' ELSE o.nome END centro,
      CASE WHEN r.obra_id IS NULL THEN r.cliente_nome ELSE NULL END cliente,c.nome categoria
    FROM public.parcelas p JOIN public.receitas r ON r.id=p.receita_id
    JOIN public.financeiro_categorias c ON c.id=r.categoria_id AND c.empresa_id=_empresa
    LEFT JOIN public.obras o ON o.id=r.obra_id AND o.empresa_id=_empresa
    WHERE p.empresa_id=_empresa AND r.empresa_id=_empresa
      AND (_centro='todos' OR (_centro='administrativo' AND r.obra_id IS NULL) OR r.obra_id=_obra)
  ), d AS MATERIALIZED (
    SELECT d.id,d.valor,d.data_pagamento,d.data_vencimento,d.status,d.descricao,
      CASE WHEN d.obra_id IS NULL THEN 'J&A Administrativo' ELSE o.nome END centro,c.nome categoria
    FROM public.despesas d JOIN public.financeiro_categorias c ON c.id=d.categoria_id AND c.empresa_id=_empresa
    LEFT JOIN public.obras o ON o.id=d.obra_id AND o.empresa_id=_empresa
    WHERE d.empresa_id=_empresa AND (_centro='todos' OR (_centro='administrativo' AND d.obra_id IS NULL) OR d.obra_id=_obra)
  ), movimentos AS (
    SELECT p.data_recebimento data,'entrada'::text tipo,false previsto,
      p.descricao || CASE WHEN coalesce(p.numero_parcelas,1) > 1 THEN ' — parcela ' || p.numero_parcela || '/' || coalesce(p.numero_parcelas,1) ELSE '' END descricao,
      p.centro,p.cliente,p.categoria,round(p.valor,2) valor,'parcela'::text origem,p.id origem_id
    FROM p WHERE p.data_recebimento BETWEEN _inicio AND _fim
    UNION ALL
    SELECT d.data_pagamento,'saida',false,d.descricao,d.centro,NULL::text,d.categoria,round(d.valor,2),'despesa',d.id
    FROM d WHERE d.status='pago' AND d.data_pagamento BETWEEN _inicio AND _fim
    UNION ALL
    SELECT p.data_vencimento,'entrada',true,p.descricao || CASE WHEN coalesce(p.numero_parcelas,1) > 1 THEN ' — parcela ' || p.numero_parcela || '/' || coalesce(p.numero_parcelas,1) ELSE '' END,
      p.centro,p.cliente,p.categoria,round(p.valor,2),'parcela',p.id
    FROM p WHERE _previstos IS TRUE AND p.data_recebimento IS NULL AND p.data_vencimento BETWEEN greatest(_inicio,_hoje) AND _fim
    UNION ALL
    SELECT d.data_vencimento,'saida',true,d.descricao,d.centro,NULL::text,d.categoria,round(d.valor,2),'despesa',d.id
    FROM d WHERE _previstos IS TRUE AND d.status='pendente' AND d.data_vencimento BETWEEN greatest(_inicio,_hoje) AND _fim
  )
  SELECT jsonb_build_object('saldo_inicial',round(
    coalesce((SELECT sum(valor) FROM p WHERE data_recebimento<_inicio),0)-coalesce((SELECT sum(valor) FROM d WHERE status='pago' AND data_pagamento<_inicio),0),2),
    'movimentos',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY data,previsto,tipo,origem_id) FROM movimentos m),'[]'::jsonb)) INTO _resultado;
  RETURN _resultado;
END;
$function$;