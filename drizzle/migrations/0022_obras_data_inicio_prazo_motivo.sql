ALTER TABLE public.obras ADD COLUMN IF NOT EXISTS data_inicio_prazo_motivo text NULL;
COMMENT ON COLUMN public.obras.data_inicio_prazo_motivo IS
 'Justificativa exibida ao cliente quando o início da contagem do prazo difere do início contratual.';