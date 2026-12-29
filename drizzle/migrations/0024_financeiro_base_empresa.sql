CREATE TABLE public.financeiro_categorias (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 empresa_id uuid NOT NULL REFERENCES public.empresas(id),
 tipo text NOT NULL CHECK (tipo IN ('receita','despesa')),
 grupo text NOT NULL CHECK (grupo IN ('receita','imposto','custo_direto','despesa_fixa','investimento')),
 codigo text NOT NULL, nome text NOT NULL, ordem integer NOT NULL DEFAULT 0,
 ativo boolean NOT NULL DEFAULT true, sistema boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (empresa_id,codigo),
 CHECK ((tipo='receita' AND grupo='receita') OR (tipo='despesa' AND grupo IN ('imposto','custo_direto','despesa_fixa','investimento')))
);
REVOKE ALL ON public.financeiro_categorias FROM PUBLIC, anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.financeiro_categorias TO authenticated;
GRANT ALL ON public.financeiro_categorias TO service_role;
CREATE INDEX financeiro_categorias_empresa_tipo_idx ON public.financeiro_categorias(empresa_id,tipo);
ALTER TABLE public.financeiro_categorias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Gestores select categorias" ON public.financeiro_categorias FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'super_admin')) OR ((select public.has_role((select auth.uid()),'admin')) AND empresa_id=(select public.get_user_empresa_id((select auth.uid())))));
CREATE POLICY "Gestores insert categorias" ON public.financeiro_categorias FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'super_admin')) OR ((select public.has_role((select auth.uid()),'admin')) AND empresa_id=(select public.get_user_empresa_id((select auth.uid())))));
CREATE POLICY "Gestores update categorias" ON public.financeiro_categorias FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'super_admin')) OR ((select public.has_role((select auth.uid()),'admin')) AND empresa_id=(select public.get_user_empresa_id((select auth.uid()))))) WITH CHECK ((select public.has_role((select auth.uid()),'super_admin')) OR ((select public.has_role((select auth.uid()),'admin')) AND empresa_id=(select public.get_user_empresa_id((select auth.uid())))));
CREATE POLICY "Gestores delete categorias" ON public.financeiro_categorias FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'super_admin')) OR ((select public.has_role((select auth.uid()),'admin')) AND empresa_id=(select public.get_user_empresa_id((select auth.uid())))));
CREATE TRIGGER update_financeiro_categorias_updated_at BEFORE UPDATE ON public.financeiro_categorias FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE FUNCTION public.proteger_financeiro_categoria_sistema() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF OLD.sistema THEN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Categoria de sistema não pode ser excluída.'; END IF;
  IF NEW.codigo IS DISTINCT FROM OLD.codigo THEN RAISE EXCEPTION 'O código de uma categoria de sistema não pode ser alterado.'; END IF;
  IF NOT NEW.sistema THEN RAISE EXCEPTION 'A proteção de uma categoria de sistema não pode ser removida.'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.proteger_financeiro_categoria_sistema() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.proteger_financeiro_categoria_sistema() TO service_role;
CREATE TRIGGER proteger_financeiro_categoria_sistema BEFORE UPDATE OR DELETE ON public.financeiro_categorias FOR EACH ROW EXECUTE FUNCTION public.proteger_financeiro_categoria_sistema();
CREATE FUNCTION public.seed_financeiro_categorias(_empresa_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO public.financeiro_categorias(empresa_id,tipo,grupo,codigo,nome,ordem,sistema)
 SELECT _empresa_id,CASE WHEN v.grupo='receita' THEN 'receita' ELSE 'despesa' END,v.grupo,v.codigo,v.nome,v.ordem,v.sistema
 FROM (VALUES
 ('obras_reformas','Obras e reformas','receita',1,true),
 ('laudos_inspecoes','Laudos e inspeções','receita',2,false),
 ('pericia_assistencia','Perícia / assistência técnica','receita',3,false),
 ('consultoria','Consultoria','receita',4,false),
 ('saude_predial','Plano de Saúde Predial','receita',5,false),
 ('outras_receitas','Outras receitas','receita',6,true),
 ('das','DAS Simples Nacional','imposto',7,true),
 ('iss_retido','ISS retido','imposto',8,false),
 ('mao_obra_propria','Mão de obra própria (diárias)','custo_direto',9,true),
 ('materiais','Materiais','custo_direto',10,true),
 ('locacao_equipamentos','Locação de equipamentos','custo_direto',11,false),
 ('ferramentas_consumiveis','Ferramentas e consumíveis','custo_direto',12,true),
 ('epi','EPI','custo_direto',13,false),
 ('combustivel_obra','Combustível/transporte de obra','custo_direto',14,false),
 ('cacamba_descarte','Caçamba/descarte','custo_direto',15,false),
 ('art_taxas','ART e taxas','custo_direto',16,false),
 ('ensaios_laboratorio','Ensaios/laboratório','custo_direto',17,false),
 ('manutencao_ferramentas','Manutenção de ferramentas','custo_direto',18,true),
 ('pro_labore','Pró-labore','despesa_fixa',19,false),
 ('contador','Contador','despesa_fixa',20,false),
 ('veiculos','Veículos (parcela, seguro, IPVA)','despesa_fixa',21,false),
 ('softwares','Softwares','despesa_fixa',22,false),
 ('telefone_internet','Telefone/internet','despesa_fixa',23,false),
 ('crea_anuidades','CREA/anuidades','despesa_fixa',24,false),
 ('marketing','Marketing','despesa_fixa',25,false),
 ('tarifas_bancarias','Tarifas bancárias','despesa_fixa',26,false),
 ('mao_obra_fora_obra','Mão de obra fora de obra','despesa_fixa',27,true),
 ('outros_revisar','Outros (revisar)','despesa_fixa',28,true),
 ('equipamentos_permanentes','Ferramentas e equipamentos permanentes','investimento',29,false)
 ) AS v(codigo,nome,grupo,ordem,sistema)
 ON CONFLICT (empresa_id,codigo) DO NOTHING;
$$;
REVOKE EXECUTE ON FUNCTION public.seed_financeiro_categorias(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.seed_financeiro_categorias(uuid) TO service_role;
SELECT public.seed_financeiro_categorias(id) FROM public.empresas;
CREATE FUNCTION public.seed_financeiro_categorias_nova_empresa() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN PERFORM public.seed_financeiro_categorias(NEW.id); RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.seed_financeiro_categorias_nova_empresa() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.seed_financeiro_categorias_nova_empresa() TO service_role;
CREATE TRIGGER seed_financeiro_categorias_nova_empresa AFTER INSERT ON public.empresas FOR EACH ROW EXECUTE FUNCTION public.seed_financeiro_categorias_nova_empresa();
ALTER TABLE public.receitas ALTER COLUMN obra_id DROP NOT NULL,
 ADD COLUMN categoria_id uuid REFERENCES public.financeiro_categorias(id) ON DELETE RESTRICT,
 ADD COLUMN cliente_nome text, ADD COLUMN cliente_documento text;
ALTER TABLE public.despesas ALTER COLUMN obra_id DROP NOT NULL,
 ADD COLUMN categoria_id uuid REFERENCES public.financeiro_categorias(id) ON DELETE RESTRICT,
 ADD COLUMN status text CHECK(status IN ('pendente','pago')),
 ADD COLUMN data_pagamento date,
 ADD COLUMN fechamento_id uuid REFERENCES public.funcionario_fechamentos(id) ON DELETE SET NULL;
-- Preserve também os timestamps antigos durante a classificação inicial.
ALTER TABLE public.receitas DISABLE TRIGGER trg_updated_at_receitas;
ALTER TABLE public.receitas DISABLE TRIGGER update_receitas_updated_at;
ALTER TABLE public.despesas DISABLE TRIGGER trg_updated_at_despesas;
ALTER TABLE public.despesas DISABLE TRIGGER update_despesas_updated_at;
UPDATE public.receitas r SET categoria_id=c.id FROM public.financeiro_categorias c WHERE c.empresa_id=r.empresa_id AND c.codigo='obras_reformas';
UPDATE public.despesas d SET categoria_id=c.id,status=CASE WHEN d.tipo_pagamento='prazo' THEN 'pendente' ELSE 'pago' END,data_pagamento=CASE WHEN d.tipo_pagamento='prazo' THEN NULL ELSE d.data END FROM public.financeiro_categorias c WHERE c.empresa_id=d.empresa_id AND c.codigo=CASE d.tipo WHEN 'material' THEN 'materiais' WHEN 'mao_obra' THEN 'mao_obra_propria' WHEN 'ferramenta' THEN 'ferramentas_consumiveis' WHEN 'manutencao' THEN 'manutencao_ferramentas' ELSE 'outros_revisar' END;
ALTER TABLE public.receitas ENABLE TRIGGER trg_updated_at_receitas;
ALTER TABLE public.receitas ENABLE TRIGGER update_receitas_updated_at;
ALTER TABLE public.despesas ENABLE TRIGGER trg_updated_at_despesas;
ALTER TABLE public.despesas ENABLE TRIGGER update_despesas_updated_at;
ALTER TABLE public.receitas ALTER COLUMN categoria_id SET NOT NULL,
 ADD CONSTRAINT receitas_cliente_avulso_check CHECK(obra_id IS NOT NULL OR (coalesce(btrim(cliente_nome),'')<>'' AND cliente_documento IS NOT NULL AND regexp_replace(upper(cliente_documento),'[^A-Z0-9]','','g') ~ '^([A-Z0-9]{11}|[A-Z0-9]{14})$'));
ALTER TABLE public.despesas ALTER COLUMN categoria_id SET NOT NULL,ALTER COLUMN status SET NOT NULL,
 ADD CONSTRAINT despesas_pagamento_status_check CHECK((status='pago')=(data_pagamento IS NOT NULL));
CREATE INDEX receitas_categoria_id_idx ON public.receitas(categoria_id);
CREATE INDEX despesas_categoria_id_idx ON public.despesas(categoria_id);
CREATE INDEX despesas_fechamento_id_idx ON public.despesas(fechamento_id);
CREATE INDEX despesas_empresa_status_vencimento_idx ON public.despesas(empresa_id,status,data_vencimento);
ALTER TABLE public.receitas DROP CONSTRAINT receitas_obra_id_fkey;
ALTER TABLE public.receitas ADD CONSTRAINT receitas_obra_id_fkey FOREIGN KEY(obra_id) REFERENCES public.obras(id) ON DELETE RESTRICT;
ALTER TABLE public.despesas DROP CONSTRAINT despesas_obra_id_fkey;
ALTER TABLE public.despesas ADD CONSTRAINT despesas_obra_id_fkey FOREIGN KEY(obra_id) REFERENCES public.obras(id) ON DELETE RESTRICT;
CREATE FUNCTION public.validar_categoria_lancamento_financeiro() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
REVOKE EXECUTE ON FUNCTION public.validar_categoria_lancamento_financeiro() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.validar_categoria_lancamento_financeiro() TO service_role;
-- Executa depois de set_empresa_id_* (ordem alfabética dos triggers).
CREATE TRIGGER z_validar_categoria_financeira BEFORE INSERT OR UPDATE ON public.receitas FOR EACH ROW EXECUTE FUNCTION public.validar_categoria_lancamento_financeiro();
CREATE TRIGGER z_validar_categoria_financeira BEFORE INSERT OR UPDATE ON public.despesas FOR EACH ROW EXECUTE FUNCTION public.validar_categoria_lancamento_financeiro();
DROP FUNCTION public.criar_receita_com_parcelas(uuid,text,numeric,text,text,jsonb,uuid);
CREATE FUNCTION public.criar_receita_com_parcelas(_obra_id uuid,_descricao text,_valor_total numeric,_forma_pagamento text,_observacoes text,_parcelas jsonb,_chave_envio uuid DEFAULT NULL,_cliente_nome text DEFAULT NULL,_cliente_documento text DEFAULT NULL,_categoria_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE _id uuid; _empresa uuid; _n int; _soma numeric; item jsonb; i int := 0;
BEGIN
  IF _chave_envio IS NOT NULL THEN
    SELECT id INTO _id FROM public.receitas WHERE chave_envio = _chave_envio;
    IF _id IS NOT NULL THEN RETURN _id; END IF;
  END IF;
  IF _parcelas IS NULL OR jsonb_typeof(_parcelas) <> 'array' OR jsonb_array_length(_parcelas) < 1 THEN
    RAISE EXCEPTION 'Informe ao menos uma parcela.';
  END IF;
  _n := jsonb_array_length(_parcelas);
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(_parcelas) e
             WHERE coalesce((e->>'valor')::numeric, 0) <= 0 OR (e->>'data_vencimento') IS NULL) THEN
    RAISE EXCEPTION 'Cada parcela precisa de valor maior que zero e data de vencimento.';
  END IF;
  SELECT sum((e->>'valor')::numeric) INTO _soma FROM jsonb_array_elements(_parcelas) e;
  IF abs(_soma - _valor_total) > 0.005 THEN
    RAISE EXCEPTION 'A soma das parcelas (R$ %) é diferente do valor total (R$ %).', round(_soma, 2), round(_valor_total, 2);
  END IF;
  PERFORM set_config('app.parcelas_manuais', 'on', true);
  BEGIN
    INSERT INTO public.receitas (obra_id, descricao, valor_total, forma_pagamento, numero_parcelas, observacoes, chave_envio,cliente_nome,cliente_documento,categoria_id)
    VALUES (_obra_id, _descricao, _valor_total, _forma_pagamento, _n, _observacoes, _chave_envio,_cliente_nome,_cliente_documento,_categoria_id)
    RETURNING id, empresa_id INTO _id, _empresa;
  EXCEPTION WHEN unique_violation THEN
    IF _chave_envio IS NULL THEN RAISE; END IF;
    SELECT id INTO _id FROM public.receitas WHERE chave_envio = _chave_envio;
    PERFORM set_config('app.parcelas_manuais', 'off', true);
    RETURN _id;
  END;
  FOR item IN SELECT * FROM jsonb_array_elements(_parcelas) LOOP
    i := i + 1;
    INSERT INTO public.parcelas (receita_id, numero_parcela, valor, data_vencimento, empresa_id)
    VALUES (_id, i, (item->>'valor')::numeric, (item->>'data_vencimento')::date, _empresa);
  END LOOP;
  PERFORM set_config('app.parcelas_manuais', 'off', true);
  RETURN _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.criar_receita_com_parcelas(uuid,text,numeric,text,text,jsonb,uuid,text,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.criar_receita_com_parcelas(uuid,text,numeric,text,text,jsonb,uuid,text,text,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.auto_despesa_fechamento_funcionario() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE _nome text; item jsonb; _obra_id uuid; _valor numeric; _categoria uuid;
BEGIN
 SELECT f.nome INTO _nome FROM public.funcionarios f WHERE f.id=NEW.funcionario_id;
 -- Detalhamento ausente não impede registrar o valor fora de obra.
 IF NEW.detalhamento_obras IS NOT NULL AND jsonb_typeof(NEW.detalhamento_obras)='array' THEN
  FOR item IN SELECT * FROM jsonb_array_elements(NEW.detalhamento_obras) LOOP
   IF (item->>'obra_id') IS NULL OR btrim(item->>'obra_id')='' THEN CONTINUE; END IF;
   _obra_id:=(item->>'obra_id')::uuid;
   _valor:=coalesce((item->>'valor')::numeric,0);
   IF _valor<=0 THEN CONTINUE; END IF;
   INSERT INTO public.despesas(obra_id,tipo,descricao,valor,data,empresa_id,fechamento_id)
   VALUES(_obra_id,'mao_obra','Mão de obra - ' || coalesce(_nome,'Funcionário') || ' - quinzena ' || to_char(NEW.periodo_inicio,'DD/MM/YYYY') || ' a ' || to_char(NEW.periodo_fim,'DD/MM/YYYY'),_valor,NEW.periodo_fim,NEW.empresa_id,NEW.id);
  END LOOP;
 END IF;
 IF NEW.valor_nao_alocado>0 THEN
  SELECT c.id INTO _categoria FROM public.financeiro_categorias c WHERE c.empresa_id=NEW.empresa_id AND c.codigo='mao_obra_fora_obra';
  INSERT INTO public.despesas(obra_id,categoria_id,tipo,descricao,valor,data,empresa_id,fechamento_id)
  VALUES(NULL,_categoria,'mao_obra','Mão de obra fora de obra - ' || coalesce(_nome,'Funcionário') || ' - quinzena ' || to_char(NEW.periodo_inicio,'DD/MM/YYYY') || ' a ' || to_char(NEW.periodo_fim,'DD/MM/YYYY'),NEW.valor_nao_alocado,NEW.periodo_fim,NEW.empresa_id,NEW.id);
 END IF;
 RETURN NEW;
END $$;