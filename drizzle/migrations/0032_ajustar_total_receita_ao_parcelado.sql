CREATE FUNCTION public.ajustar_total_receita_ao_parcelado(_receita_id uuid) RETURNS numeric
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE _empresa uuid; _total numeric; _soma numeric;
BEGIN
 IF NOT (coalesce(public.has_role((select auth.uid()), 'admin'),false) OR coalesce(public.has_role((select auth.uid()), 'super_admin'),false)) THEN RAISE EXCEPTION 'Sem permissão para ajustar receitas.'; END IF;
 _empresa := public.get_user_empresa_id((select auth.uid()));
 IF _empresa IS NULL THEN RAISE EXCEPTION 'Usuário sem empresa vinculada.'; END IF;
 SELECT r.valor_total INTO _total FROM public.receitas r WHERE r.id=_receita_id AND r.empresa_id=_empresa FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Receita não encontrada na sua empresa.'; END IF;
 PERFORM p.id FROM public.parcelas p WHERE p.receita_id=_receita_id FOR UPDATE;
 SELECT coalesce(sum(p.valor),0) INTO _soma FROM public.parcelas p WHERE p.receita_id=_receita_id;
 IF NOT (_soma < _total) THEN RAISE EXCEPTION 'Não há saldo a ajustar.'; END IF;
 UPDATE public.receitas SET valor_total=_soma WHERE id=_receita_id AND empresa_id=_empresa;
 RETURN _soma;
END;
$$;
REVOKE ALL ON FUNCTION public.ajustar_total_receita_ao_parcelado(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ajustar_total_receita_ao_parcelado(uuid) TO authenticated;