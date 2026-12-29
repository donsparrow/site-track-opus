CREATE FUNCTION public.financeiro_dre(_ano int, _centro text, _regime text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $function$
DECLARE _empresa uuid; _obra uuid; _inicio date; _fim date; _resultado jsonb;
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
  IF _regime IS NULL OR _regime NOT IN ('competencia','caixa') THEN RAISE EXCEPTION 'Regime financeiro inválido.'; END IF;
  IF _ano IS NULL OR _ano < 1 OR _ano > 9999 THEN RAISE EXCEPTION 'Ano financeiro inválido.'; END IF;
  _inicio := make_date(_ano,1,1); _fim := (_inicio + interval '1 year')::date;
  WITH movimentos AS (
    SELECT CASE WHEN _regime='competencia' THEN p.data_vencimento ELSE p.data_recebimento END data,
      'receita'::text grupo,c.id categoria_id,c.nome categoria_nome,c.ordem,p.valor
    FROM public.parcelas p JOIN public.receitas r ON r.id=p.receita_id
    JOIN public.financeiro_categorias c ON c.id=r.categoria_id AND c.empresa_id=_empresa
    WHERE p.empresa_id=_empresa AND r.empresa_id=_empresa
      AND (_centro='todos' OR (_centro='administrativo' AND r.obra_id IS NULL) OR r.obra_id=_obra)
      AND (CASE WHEN _regime='competencia' THEN p.data_vencimento ELSE p.data_recebimento END) >= _inicio
      AND (CASE WHEN _regime='competencia' THEN p.data_vencimento ELSE p.data_recebimento END) < _fim
    UNION ALL
    SELECT CASE WHEN _regime='competencia' THEN d.data ELSE d.data_pagamento END,
      c.grupo,c.id,c.nome,c.ordem,d.valor
    FROM public.despesas d JOIN public.financeiro_categorias c ON c.id=d.categoria_id AND c.empresa_id=_empresa
    WHERE d.empresa_id=_empresa AND (_regime='competencia' OR d.status='pago')
      AND (_centro='todos' OR (_centro='administrativo' AND d.obra_id IS NULL) OR d.obra_id=_obra)
      AND (CASE WHEN _regime='competencia' THEN d.data ELSE d.data_pagamento END) >= _inicio
      AND (CASE WHEN _regime='competencia' THEN d.data ELSE d.data_pagamento END) < _fim
  ), linhas AS (
    SELECT to_char(data,'YYYY-MM') mes,grupo,categoria_id,categoria_nome,ordem,round(sum(valor),2) total
    FROM movimentos GROUP BY 1,2,3,4,5 HAVING sum(valor) <> 0
  )
  SELECT jsonb_build_object('ano',_ano,'regime',_regime,'linhas',coalesce(jsonb_agg(to_jsonb(l) ORDER BY mes,ordem,grupo,categoria_nome,categoria_id),'[]'::jsonb)) INTO _resultado FROM linhas l;
  RETURN _resultado;
END;
$function$;
REVOKE ALL ON FUNCTION public.financeiro_dre(int,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.financeiro_dre(int,text,text) TO authenticated;

CREATE FUNCTION public.financeiro_rentabilidade_obras(_centro text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $function$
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
  IF _centro='administrativo' THEN RETURN '[]'::jsonb; END IF;
  WITH receitas_obra AS (
    SELECT r.obra_id,sum(r.valor_total) contrato FROM public.receitas r
    WHERE r.empresa_id=_empresa AND r.obra_id IS NOT NULL GROUP BY r.obra_id
  ), parcelas_obra AS (
    SELECT r.obra_id,
      coalesce(sum(p.valor) FILTER(WHERE p.data_recebimento IS NOT NULL),0) recebido,
      coalesce(sum(p.valor) FILTER(WHERE p.data_recebimento IS NULL),0) a_receber,
      coalesce(sum(p.valor) FILTER(WHERE p.data_vencimento<=_hoje),0) faturado
    FROM public.parcelas p JOIN public.receitas r ON r.id=p.receita_id
    WHERE p.empresa_id=_empresa AND r.empresa_id=_empresa AND r.obra_id IS NOT NULL GROUP BY r.obra_id
  ), custos AS (
    SELECT d.obra_id,
      coalesce(sum(d.valor) FILTER(WHERE c.codigo='mao_obra_propria'),0) diarias,
      coalesce(sum(d.valor) FILTER(WHERE c.codigo='materiais'),0) materiais,
      coalesce(sum(d.valor) FILTER(WHERE c.codigo NOT IN ('mao_obra_propria','materiais')),0) outros_custos
    FROM public.despesas d JOIN public.financeiro_categorias c ON c.id=d.categoria_id AND c.empresa_id=_empresa
    WHERE d.empresa_id=_empresa AND d.data<=_hoje AND c.grupo='custo_direto' AND d.obra_id IS NOT NULL GROUP BY d.obra_id
  ), aditivos AS (
    SELECT obra_id,sum(valor) valor FROM public.obra_aditivo_valores WHERE empresa_id=_empresa GROUP BY obra_id
  ), base AS (
    SELECT o.id obra_id,o.nome,o.status,
      CASE WHEN f.valor_contrato IS NOT NULL THEN f.valor_contrato+coalesce(a.valor,0) ELSE coalesce(r.contrato,0) END contrato,
      f.valor_contrato IS NOT NULL contrato_informado,
      coalesce(p.recebido,0) recebido,coalesce(p.a_receber,0) a_receber,coalesce(p.faturado,0) faturado,
      coalesce(c.diarias,0) diarias,coalesce(c.materiais,0) materiais,coalesce(c.outros_custos,0) outros_custos,
      coalesce(c.diarias,0)+coalesce(c.materiais,0)+coalesce(c.outros_custos,0) custos_diretos
    FROM public.obras o LEFT JOIN receitas_obra r ON r.obra_id=o.id LEFT JOIN parcelas_obra p ON p.obra_id=o.id
    LEFT JOIN custos c ON c.obra_id=o.id LEFT JOIN public.obra_fisico_financeiro f ON f.obra_id=o.id AND f.empresa_id=_empresa
    LEFT JOIN aditivos a ON a.obra_id=o.id
    WHERE o.empresa_id=_empresa AND (_centro='todos' OR o.id=_obra)
      AND (r.obra_id IS NOT NULL OR EXISTS(SELECT 1 FROM public.despesas d WHERE d.obra_id=o.id AND d.empresa_id=_empresa))
  ), linhas AS (
    SELECT obra_id,nome,status,round(contrato,2) contrato,contrato_informado,round(recebido,2) recebido,
      round(a_receber,2) a_receber,round(faturado,2) faturado,round(diarias,2) diarias,round(materiais,2) materiais,
      round(outros_custos,2) outros_custos,round(custos_diretos,2) custos_diretos,round(faturado-custos_diretos,2) resultado,
      round((faturado-custos_diretos)/nullif(faturado,0)*100,2) margem_pct,
      round(custos_diretos/nullif(contrato,0)*100,2) custo_sobre_contrato_pct FROM base
  )
  SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY nome,obra_id),'[]'::jsonb) INTO _resultado FROM linhas l;
  RETURN _resultado;
END;
$function$;
REVOKE ALL ON FUNCTION public.financeiro_rentabilidade_obras(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.financeiro_rentabilidade_obras(text) TO authenticated;

CREATE FUNCTION public.financeiro_fluxo_caixa(_inicio date, _fim date, _centro text, _previstos boolean)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $function$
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
      p.descricao || ' — parcela ' || p.numero_parcela || '/' || coalesce(p.numero_parcelas,1) descricao,
      p.centro,p.cliente,p.categoria,round(p.valor,2) valor,'parcela'::text origem,p.id origem_id
    FROM p WHERE p.data_recebimento BETWEEN _inicio AND _fim
    UNION ALL
    SELECT d.data_pagamento,'saida',false,d.descricao,d.centro,NULL::text,d.categoria,round(d.valor,2),'despesa',d.id
    FROM d WHERE d.status='pago' AND d.data_pagamento BETWEEN _inicio AND _fim
    UNION ALL
    SELECT p.data_vencimento,'entrada',true,p.descricao || ' — parcela ' || p.numero_parcela || '/' || coalesce(p.numero_parcelas,1),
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
REVOKE ALL ON FUNCTION public.financeiro_fluxo_caixa(date,date,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.financeiro_fluxo_caixa(date,date,text,boolean) TO authenticated;
