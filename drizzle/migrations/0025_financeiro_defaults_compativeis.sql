ALTER TABLE public.receitas ALTER COLUMN categoria_id SET DEFAULT NULL;
ALTER TABLE public.despesas ALTER COLUMN categoria_id SET DEFAULT NULL, ALTER COLUMN status SET DEFAULT NULL;
COMMENT ON COLUMN public.receitas.categoria_id IS 'Obrigatória após o trigger; DEFAULT NULL permite omissão por clientes legados e preenchimento automático.';
COMMENT ON COLUMN public.despesas.categoria_id IS 'Obrigatória após o trigger; DEFAULT NULL permite omissão por clientes legados e preenchimento automático.';
COMMENT ON COLUMN public.despesas.status IS 'Obrigatório após o trigger; DEFAULT NULL permite omissão por clientes legados e preenchimento automático.';