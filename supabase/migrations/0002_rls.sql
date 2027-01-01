-- =============================================================================
-- Gestão de Visitas — Row Level Security (RLS)
-- =============================================================================

-- Helpers de autorização (security definer evita recursão de RLS).
create or replace function public.is_authorized()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and is_active = true
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

alter table public.profiles enable row level security;
alter table public.public_keys enable row level security;
alter table public.key_shares enable row level security;
alter table public.recovery_keys enable row level security;
alter table public.key_state enable row level security;
alter table public.visits enable row level security;

-- profiles ------------------------------------------------------------------
create policy "profiles_select" on public.profiles
  for select using (auth.uid() = user_id or public.is_admin());
create policy "profiles_insert" on public.profiles
  for insert with check (public.is_admin());
create policy "profiles_update" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());
create policy "profiles_delete" on public.profiles
  for delete using (public.is_admin());

-- public_keys ---------------------------------------------------------------
-- Um utilizador só publica/consulta as suas próprias chaves; o admin vê todas.
create policy "public_keys_select" on public.public_keys
  for select using (auth.uid() = user_id or public.is_admin());
create policy "public_keys_insert" on public.public_keys
  for insert with check (auth.uid() = user_id);
create policy "public_keys_update" on public.public_keys
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "public_keys_delete" on public.public_keys
  for delete using (auth.uid() = user_id or public.is_admin());

-- key_shares -----------------------------------------------------------------
-- O admin distribui a chave; cada utilizador pode também gravar a sua própria
-- partilha (recuperação / novo dispositivo), mas apenas se ainda autorizado.
create policy "key_shares_select" on public.key_shares
  for select using (auth.uid() = user_id or public.is_admin());
create policy "key_shares_insert" on public.key_shares
  for insert with check (
    public.is_admin()
    or (public.is_authorized() and auth.uid() = user_id)
  );
create policy "key_shares_delete" on public.key_shares
  for delete using (public.is_admin());

-- recovery_keys --------------------------------------------------------------
-- Qualquer utilizador autorizado pode ler (para recuperar com a frase);
-- só o admin cria/altera.
create policy "recovery_select" on public.recovery_keys
  for select using (public.is_authorized());
create policy "recovery_insert" on public.recovery_keys
  for insert with check (public.is_admin());
create policy "recovery_update" on public.recovery_keys
  for update using (public.is_admin()) with check (public.is_admin());
create policy "recovery_delete" on public.recovery_keys
  for delete using (public.is_admin());

-- key_state ------------------------------------------------------------------
create policy "key_state_select" on public.key_state
  for select using (public.is_authorized());
create policy "key_state_insert" on public.key_state
  for insert with check (public.is_admin());
create policy "key_state_update" on public.key_state
  for update using (public.is_admin()) with check (public.is_admin());

-- visits ---------------------------------------------------------------------
-- Todos os utilizadores autorizados podem ler/escrever (a decifragem é local).
create policy "visits_select" on public.visits
  for select using (public.is_authorized());
create policy "visits_insert" on public.visits
  for insert with check (public.is_authorized());
create policy "visits_update" on public.visits
  for update using (public.is_authorized()) with check (public.is_authorized());
create policy "visits_delete" on public.visits
  for delete using (public.is_authorized());

-- Permissões ------------------------------------------------------------------
-- O Supabase concede por omissão privilégios a anon/authenticated em tabelas
-- novas do schema public. Aqui aplica-se o mínimo privilégio: o papel anon
-- não recebe nada (nem TRUNCATE/REFERENCES/TRIGGER) e authenticated só tem
-- SELECT/INSERT/UPDATE/DELETE, sempre filtrado pelas políticas de RLS acima.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke execute on all functions in schema public from anon, public;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.profiles,
  public.public_keys,
  public.key_shares,
  public.recovery_keys,
  public.key_state,
  public.visits
  to authenticated;

grant execute on function public.is_authorized() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- service_role é usado apenas pelas Edge Functions (nunca no frontend) e
-- ignora RLS por definição do Supabase; ainda assim precisa de privilégios.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
