ALTER TABLE public.obras ADD COLUMN IF NOT EXISTS cpf_cnpj text;
COMMENT ON COLUMN public.obras.cpf_cnpj IS 'CPF ou CNPJ da própria obra (ex.: condomínio). Salvo sem pontuação, em maiúsculas.';