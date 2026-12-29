CREATE FUNCTION public.financeiro_visao_geral(_inicio date, _fim date, _centro text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
DECLARE _hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date; _obra uuid; _ano date; _resultado jsonb;
BEGIN
 IF NOT (coalesce(public.has_role((select auth.uid()), 'admin'),false) OR coalesce(public.has_role((select auth.uid()), 'super_admin'),false)) THEN
  RAISE EXCEPTION 'Sem permissão para o Financeiro.';
 END IF;
 IF _inicio IS NULL OR _fim IS NULL OR _inicio > _fim THEN RAISE EXCEPTION 'Período financeiro inválido.'; END IF;
 IF _centro IS NULL THEN RAISE EXCEPTION 'Centro financeiro inválido.'; END IF;
 IF _centro NOT IN ('todos','administrativo') THEN
  BEGIN _obra := _centro::uuid; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'Centro financeiro inválido.'; END;
 END IF;
 _ano := date_trunc('year',_fim)::date;
 WITH
 p AS MATERIALIZED (
  SELECT p.valor,p.data_recebimento,p.data_vencimento,r.obra_id,r.categoria_id
  FROM public.parcelas p JOIN public.receitas r ON r.id=p.receita_id
  WHERE _centro='todos' OR (_centro='administrativo' AND r.obra_id IS NULL) OR r.obra_id=_obra
 ),
 d AS MATERIALIZED (
  SELECT d.valor,d.status,d.data_pagamento,d.data_vencimento,d.data,d.obra_id,d.categoria_id,c.grupo
  FROM public.despesas d JOIN public.financeiro_categorias c ON c.id=d.categoria_id
  WHERE _centro='todos' OR (_centro='administrativo' AND d.obra_id IS NULL) OR d.obra_id=_obra
 ),
 pk AS (
  SELECT coalesce(sum(valor) FILTER(WHERE data_recebimento BETWEEN _inicio AND _fim),0) recebido,
   coalesce(sum(valor) FILTER(WHERE data_recebimento IS NULL AND data_vencimento BETWEEN _hoje AND _hoje+30),0) a_receber_30,
   coalesce(sum(valor) FILTER(WHERE data_recebimento IS NULL AND data_vencimento<_hoje),0) a_receber_vencido,
   count(*) FILTER(WHERE data_recebimento IS NULL AND data_vencimento<_hoje) a_receber_vencido_qtd,
   coalesce(sum(valor) FILTER(WHERE data_vencimento BETWEEN _inicio AND _fim),0) receita_competencia,
   coalesce(sum(valor) FILTER(WHERE data_recebimento<=_hoje),0) recebido_atual,
   coalesce(sum(valor) FILTER(WHERE data_recebimento<_ano),0) recebido_anterior
  FROM p
 ),
 dk AS (
  SELECT coalesce(sum(valor) FILTER(WHERE status='pago' AND data_pagamento BETWEEN _inicio AND _fim),0) pago,
   coalesce(sum(valor) FILTER(WHERE status='pendente' AND data_vencimento BETWEEN _hoje AND _hoje+30),0) a_pagar_30,
   coalesce(sum(valor) FILTER(WHERE status='pendente' AND data_vencimento<_hoje),0) a_pagar_vencido,
   count(*) FILTER(WHERE status='pendente' AND data_vencimento<_hoje) a_pagar_vencido_qtd,
   coalesce(sum(valor) FILTER(WHERE status='pendente' AND data_vencimento IS NULL),0) a_pagar_sem_vencimento,
   count(*) FILTER(WHERE status='pendente' AND data_vencimento IS NULL) a_pagar_sem_vencimento_qtd,
   coalesce(sum(valor) FILTER(WHERE grupo='imposto' AND data BETWEEN _inicio AND _fim),0) impostos_competencia,
   coalesce(sum(valor) FILTER(WHERE grupo='custo_direto' AND data BETWEEN _inicio AND _fim),0) custos_diretos_competencia,
   coalesce(sum(valor) FILTER(WHERE status='pago' AND data_pagamento<=_hoje),0) pago_atual,
   coalesce(sum(valor) FILTER(WHERE status='pago' AND data_pagamento<_ano),0) pago_anterior
  FROM d
 ),
 meses AS (SELECT (_ano + make_interval(months=>i))::date mes FROM generate_series(0,11) i),
 movimentos AS (
  SELECT m.mes,
   coalesce((SELECT sum(p.valor) FROM p WHERE p.data_recebimento>=m.mes AND p.data_recebimento<(m.mes+interval '1 month')::date),0) entradas,
   coalesce((SELECT sum(d.valor) FROM d WHERE d.status='pago' AND d.data_pagamento>=m.mes AND d.data_pagamento<(m.mes+interval '1 month')::date),0) saidas
  FROM meses m
 ),
 mensal AS (
  SELECT mes,entradas,saidas,(SELECT recebido_anterior FROM pk)-(SELECT pago_anterior FROM dk)+sum(entradas-saidas) OVER(ORDER BY mes) saldo_acumulado FROM movimentos
 ),
 pontos AS (
  SELECT _hoje+7*i data,
   (SELECT recebido_atual FROM pk)-(SELECT pago_atual FROM dk)
    +coalesce((SELECT sum(p.valor) FROM p WHERE p.data_recebimento IS NULL AND p.data_vencimento>=_hoje AND p.data_vencimento<_hoje+7*i),0)
    -coalesce((SELECT sum(d.valor) FROM d WHERE d.status='pendente' AND d.data_vencimento>=_hoje AND d.data_vencimento<_hoje+7*i),0) saldo
  FROM generate_series(0,13) i
 ),
 dc AS (
  SELECT c.id categoria_id,c.nome,c.grupo,sum(d.valor) total FROM d JOIN public.financeiro_categorias c ON c.id=d.categoria_id WHERE d.data BETWEEN _inicio AND _fim GROUP BY c.id,c.nome,c.grupo
 ),
 rc AS (
  SELECT c.id categoria_id,c.nome,sum(p.valor) total FROM p JOIN public.financeiro_categorias c ON c.id=p.categoria_id WHERE p.data_vencimento BETWEEN _inicio AND _fim GROUP BY c.id,c.nome
 ),
 margens AS (
  SELECT o.id obra_id,o.nome,
   coalesce((SELECT sum(p.valor) FROM p WHERE p.obra_id=o.id AND p.data_vencimento<=_hoje),0) faturado,
   coalesce((SELECT sum(d.valor) FROM d WHERE d.obra_id=o.id AND d.grupo='custo_direto' AND d.data<=_hoje),0) custos_diretos
  FROM public.obras o
  WHERE _centro<>'administrativo' AND (_centro='todos' OR o.id=_obra)
   AND (EXISTS(SELECT 1 FROM p WHERE p.obra_id=o.id) OR EXISTS(SELECT 1 FROM d WHERE d.obra_id=o.id) OR EXISTS(SELECT 1 FROM public.receitas r WHERE r.obra_id=o.id))
 )
 SELECT jsonb_build_object(
  'kpis',jsonb_build_object(
   'recebido',round(pk.recebido,2),'pago',round(dk.pago,2),'saldo_periodo',round(pk.recebido-dk.pago,2),
   'a_receber_30',round(pk.a_receber_30,2),'a_receber_vencido',round(pk.a_receber_vencido,2),'a_receber_vencido_qtd',pk.a_receber_vencido_qtd,
   'a_pagar_30',round(dk.a_pagar_30,2),'a_pagar_vencido',round(dk.a_pagar_vencido,2),'a_pagar_vencido_qtd',dk.a_pagar_vencido_qtd,
   'a_pagar_sem_vencimento',round(dk.a_pagar_sem_vencimento,2),'a_pagar_sem_vencimento_qtd',dk.a_pagar_sem_vencimento_qtd,
   'receita_competencia',round(pk.receita_competencia,2),'impostos_competencia',round(dk.impostos_competencia,2),'custos_diretos_competencia',round(dk.custos_diretos_competencia,2),
   'margem_contribuicao_pct',round((pk.receita_competencia-dk.impostos_competencia-dk.custos_diretos_competencia)/nullif(pk.receita_competencia,0)*100,2)),
  'mensal',coalesce((SELECT jsonb_agg(jsonb_build_object('mes',to_char(mes,'YYYY-MM'),'entradas',round(entradas,2),'saidas',round(saidas,2),'saldo_acumulado',round(saldo_acumulado,2)) ORDER BY mes) FROM mensal),'[]'::jsonb),
  'projecao',jsonb_build_object('saldo_atual',round(pk.recebido_atual-dk.pago_atual,2),'pontos',(SELECT jsonb_agg(jsonb_build_object('data',to_char(data,'YYYY-MM-DD'),'saldo',round(saldo,2)) ORDER BY data) FROM pontos)),
  'despesas_categoria',coalesce((SELECT jsonb_agg(jsonb_build_object('categoria_id',categoria_id,'nome',nome,'grupo',grupo,'total',round(total,2)) ORDER BY total DESC,nome,categoria_id) FROM dc),'[]'::jsonb),
  'receitas_categoria',coalesce((SELECT jsonb_agg(jsonb_build_object('categoria_id',categoria_id,'nome',nome,'total',round(total,2)) ORDER BY total DESC,nome,categoria_id) FROM rc),'[]'::jsonb),
  'margem_obras',coalesce((SELECT jsonb_agg(jsonb_build_object('obra_id',obra_id,'nome',nome,'faturado',round(faturado,2),'custos_diretos',round(custos_diretos,2),'margem_pct',round((faturado-custos_diretos)/nullif(faturado,0)*100,2)) ORDER BY nome,obra_id) FROM margens),'[]'::jsonb)
 ) INTO _resultado FROM pk CROSS JOIN dk;
 RETURN _resultado;
END $$;
REVOKE EXECUTE ON FUNCTION public.financeiro_visao_geral(date,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.financeiro_visao_geral(date,date,text) TO authenticated;
CREATE INDEX IF NOT EXISTS parcelas_empresa_recebimento_idx ON public.parcelas(empresa_id,data_recebimento);
CREATE INDEX IF NOT EXISTS parcelas_empresa_vencimento_idx ON public.parcelas(empresa_id,data_vencimento);
CREATE INDEX IF NOT EXISTS despesas_empresa_pagamento_idx ON public.despesas(empresa_id,data_pagamento);
CREATE INDEX IF NOT EXISTS despesas_empresa_data_idx ON public.despesas(empresa_id,data);
DO $$
DECLARE p record; t text; regra text := '((select public.has_role((select auth.uid()), ''admin'')) AND empresa_id = (select public.get_user_empresa_id((select auth.uid())))) OR (select public.has_role((select auth.uid()), ''super_admin''))';
BEGIN
 FOR p IN SELECT tablename,policyname FROM pg_policies WHERE schemaname='public' AND tablename IN ('receitas','despesas','parcelas','financeiro_anexos') LOOP
  EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,p.tablename);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['receitas','despesas','parcelas','financeiro_anexos'] LOOP
  EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (%s)','Financeiro select '||t,t,regra);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)','Financeiro insert '||t,t,regra);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)','Financeiro update '||t,t,regra,regra);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (%s)','Financeiro delete '||t,t,regra);
 END LOOP;
END $$;
ALTER FUNCTION public.auto_despesa_manutencao() SECURITY DEFINER SET search_path=public;
ALTER FUNCTION public.auto_despesa_material() SECURITY DEFINER SET search_path=public;
ALTER FUNCTION public.auto_despesa_fechamento_funcionario() SECURITY DEFINER SET search_path=public;
REVOKE EXECUTE ON FUNCTION public.auto_despesa_manutencao(),public.auto_despesa_material(),public.auto_despesa_fechamento_funcionario() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.remover_despesas_fechamento_reaberto() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='reaberto' AND OLD.status IS DISTINCT FROM 'reaberto' THEN
  DELETE FROM public.despesas WHERE fechamento_id=NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.remover_despesas_fechamento_reaberto() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER remover_despesas_ao_reabrir AFTER UPDATE OF status ON public.funcionario_fechamentos FOR EACH ROW EXECUTE FUNCTION public.remover_despesas_fechamento_reaberto();
CREATE OR REPLACE FUNCTION public.validar_categoria_lancamento_financeiro() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _codigo text; _tipo text;
BEGIN
 IF TG_OP='INSERT' AND NEW.empresa_id IS NULL THEN NEW.empresa_id:=public.get_user_empresa_id((select auth.uid())); END IF;
 IF TG_TABLE_NAME='despesas' THEN
  _tipo:='despesa';
  IF TG_OP='INSERT' THEN
   IF NEW.categoria_id IS NULL THEN
    _codigo:=CASE NEW.tipo WHEN 'material' THEN 'materiais' WHEN 'mao_obra' THEN 'mao_obra_propria' WHEN 'ferramenta' THEN 'ferramentas_consumiveis' WHEN 'manutencao' THEN 'manutencao_ferramentas' ELSE 'outros_revisar' END;
    SELECT c.id INTO NEW.categoria_id FROM public.financeiro_categorias c WHERE c.empresa_id=NEW.empresa_id AND c.codigo=_codigo;
   END IF;
   IF NEW.status IS NULL THEN
    IF NEW.tipo_pagamento='prazo' THEN NEW.status:='pendente';
    ELSE NEW.status:='pago'; NEW.data_pagamento:=coalesce(NEW.data_pagamento,NEW.data); END IF;
   END IF;
  ELSIF TG_OP='UPDATE' THEN
   IF NEW.tipo IS DISTINCT FROM OLD.tipo AND NEW.categoria_id IS NOT DISTINCT FROM OLD.categoria_id THEN
    _codigo:=CASE NEW.tipo WHEN 'material' THEN 'materiais' WHEN 'mao_obra' THEN 'mao_obra_propria' WHEN 'ferramenta' THEN 'ferramentas_consumiveis' WHEN 'manutencao' THEN 'manutencao_ferramentas' ELSE 'outros_revisar' END;
    SELECT c.id INTO NEW.categoria_id FROM public.financeiro_categorias c WHERE c.empresa_id=NEW.empresa_id AND c.codigo=_codigo;
   END IF;
   IF NEW.tipo_pagamento IS DISTINCT FROM OLD.tipo_pagamento AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    IF OLD.tipo_pagamento='avista' AND NEW.tipo_pagamento='prazo' THEN NEW.status:='pendente'; NEW.data_pagamento:=NULL;
    ELSIF OLD.tipo_pagamento='prazo' AND NEW.tipo_pagamento='avista' AND NEW.status='pendente' THEN NEW.status:='pago'; NEW.data_pagamento:=NEW.data;
    END IF;
   END IF;
  END IF;
 ELSE
  _tipo:='receita';
  NEW.cliente_documento:=regexp_replace(upper(NEW.cliente_documento),'[^A-Z0-9]','','g');
  IF TG_OP='INSERT' AND NEW.categoria_id IS NULL THEN
   _codigo:=CASE WHEN NEW.obra_id IS NULL THEN 'outras_receitas' ELSE 'obras_reformas' END;
   SELECT c.id INTO NEW.categoria_id FROM public.financeiro_categorias c WHERE c.empresa_id=NEW.empresa_id AND c.codigo=_codigo;
  END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.financeiro_categorias c WHERE c.id=NEW.categoria_id AND c.empresa_id=NEW.empresa_id AND c.tipo=_tipo) THEN
  RAISE EXCEPTION 'A categoria precisa pertencer à mesma empresa do lançamento e ser do tipo %.',_tipo;
 END IF;
 RETURN NEW;
END $$;