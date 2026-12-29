CREATE FUNCTION public.editar_receita_parcela_unica(_parcela_id uuid, _valor numeric, _data_vencimento date, _forma_pagamento text, _descricao text, _categoria_id uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $function$
DECLARE _empresa uuid; _receita_id uuid; _total numeric; _quantidade bigint;
BEGIN
 IF NOT (coalesce(public.has_role((select auth.uid()), 'admin'),false) OR coalesce(public.has_role((select auth.uid()), 'super_admin'),false)) THEN RAISE EXCEPTION 'Sem permissão para editar recebíveis.'; END IF;
 _empresa := public.get_user_empresa_id((select auth.uid()));
 IF _empresa IS NULL THEN RAISE EXCEPTION 'Usuário sem empresa vinculada.'; END IF;
 IF _valor IS NULL OR _valor <= 0 OR _valor::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Informe um valor maior que zero.'; END IF;
 IF _data_vencimento IS NULL THEN RAISE EXCEPTION 'Informe o vencimento.'; END IF;
 IF _descricao IS NULL OR btrim(_descricao)='' THEN RAISE EXCEPTION 'Informe a descrição.'; END IF;
 SELECT p.receita_id INTO _receita_id FROM public.parcelas p JOIN public.receitas r ON r.id=p.receita_id WHERE p.id=_parcela_id AND p.empresa_id=_empresa AND r.empresa_id=_empresa;
 IF NOT FOUND THEN RAISE EXCEPTION 'Parcela não encontrada na sua empresa.'; END IF;
 SELECT r.valor_total INTO _total FROM public.receitas r WHERE r.id=_receita_id AND r.empresa_id=_empresa FOR UPDATE;
 PERFORM p.id FROM public.parcelas p WHERE p.receita_id=_receita_id FOR UPDATE;
 SELECT count(*) INTO _quantidade FROM public.parcelas p WHERE p.receita_id=_receita_id;
 IF _quantidade<>1 THEN RAISE EXCEPTION 'Esta receita tem mais de uma parcela. Edite a parcela pelo diálogo normal.'; END IF;
 IF _valor >= _total THEN
  UPDATE public.receitas SET valor_total=_valor,descricao=btrim(_descricao),categoria_id=_categoria_id WHERE id=_receita_id;
  UPDATE public.parcelas SET valor=_valor,data_vencimento=_data_vencimento,forma_pagamento=_forma_pagamento WHERE id=_parcela_id AND receita_id=_receita_id;
 ELSE
  UPDATE public.parcelas SET valor=_valor,data_vencimento=_data_vencimento,forma_pagamento=_forma_pagamento WHERE id=_parcela_id AND receita_id=_receita_id;
  UPDATE public.receitas SET valor_total=_valor,descricao=btrim(_descricao),categoria_id=_categoria_id WHERE id=_receita_id;
 END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.editar_receita_parcela_unica(uuid,numeric,date,text,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.editar_receita_parcela_unica(uuid,numeric,date,text,text,uuid) TO authenticated;