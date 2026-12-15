ALTER TABLE public.obras ADD COLUMN IF NOT EXISTS data_inicio_prazo date NULL;
COMMENT ON COLUMN public.obras.data_inicio_prazo IS 'Marco zero da contagem de prazo. NULL = primeiro diário.';