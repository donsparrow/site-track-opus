create table public.alertas_dispensados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alerta_chave text not null,
  adiado_ate date,               -- null = dispensado; com data = adiado até essa data
  created_at timestamptz not null default now(),
  constraint alertas_dispensados_user_chave_unique unique (user_id, alerta_chave)
);
alter table public.alertas_dispensados enable row level security;
create policy "alertas_dispensados_select_own" on public.alertas_dispensados for select to authenticated using (user_id = auth.uid());
create policy "alertas_dispensados_insert_own" on public.alertas_dispensados for insert to authenticated with check (user_id = auth.uid());
create policy "alertas_dispensados_update_own" on public.alertas_dispensados for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "alertas_dispensados_delete_own" on public.alertas_dispensados for delete to authenticated using (user_id = auth.uid());