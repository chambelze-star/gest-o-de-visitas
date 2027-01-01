-- =============================================================================
-- Gestão de Visitas — Estrutura inicial do esquema
-- Executar este ficheiro no SQL Editor do Supabase (ou via migração CLI).
-- =============================================================================

create extension if not exists "pgcrypto";

-- Perfis / autorizações de utilizadores (metadados não confidenciais).
create table public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null default 'member' check (role in ('admin', 'member')),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- Chaves públicas RSA dos utilizadores (uma por dispositivo).
create table public.public_keys (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  device_id       uuid not null,
  public_key_jwk  text not null,
  created_at      timestamptz not null default now(),
  unique (user_id, device_id)
);

-- Chave partilhada cifrada, uma por (utilizador, dispositivo, versão de chave).
create table public.key_shares (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  device_id    uuid not null,
  key_version  integer not null default 1,
  wrapped_key  text not null,
  created_at   timestamptz not null default now(),
  unique (user_id, device_id, key_version)
);

-- Chave partilhada cifrada com a frase de recuperação (uma por versão de chave).
create table public.recovery_keys (
  id           integer primary key,
  wrapped_key  text not null,
  salt         text not null,
  iterations   integer not null,
  key_version  integer not null,
  created_at   timestamptz not null default now()
);

-- Estado global: versão atual da chave de cifragem.
create table public.key_state (
  id                  integer primary key default 1 check (id = 1),
  current_key_version integer not null default 0,
  created_at          timestamptz not null default now()
);

insert into public.key_state (id, current_key_version) values (1, 0);

-- Registos de visitas (apenas conteúdo cifrado; sem texto simples).
create table public.visits (
  id          uuid primary key,
  ciphertext  text not null,
  iv          text not null,
  key_version integer not null,
  version     integer not null default 1,
  updated_by  uuid references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

create index visits_updated_at_idx on public.visits (updated_at desc);
create index key_shares_user_idx on public.key_shares (user_id, key_version);
create index public_keys_user_idx on public.public_keys (user_id);

-- ---------------------------------------------------------------------------
-- Perfil criado automaticamente quando um utilizador é criado em auth.users.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  first_user boolean;
begin
  -- O primeiro utilizador criado torna-se o administrador inicial.
  select count(*) = 0 into first_user from public.profiles;
  insert into public.profiles (user_id, role, is_active)
  values (new.id, case when first_user then 'admin' else 'member' end, true);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Limite máximo de 3 utilizadores ativos (aplicado no backend).
-- ---------------------------------------------------------------------------
create or replace function public.enforce_user_limit()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  cnt integer;
begin
  select count(*) into cnt from public.profiles where is_active = true;
  if cnt >= 3 then
    raise exception 'Limite máximo de 3 utilizadores atingido.';
  end if;
  return new;
end;
$$;

create trigger profiles_user_limit
  before insert on public.profiles
  for each row execute function public.enforce_user_limit();
