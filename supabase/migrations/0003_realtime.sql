-- =============================================================================
-- Gestão de Visitas — Configuração de Realtime
-- =============================================================================

-- REPLICA IDENTITY FULL garante que os eventos DELETE incluem o id do registo.
alter table public.visits replica identity full;

-- Adiciona a tabela à publicação de Realtime para sincronização via WebSockets.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'visits'
  ) then
    alter publication supabase_realtime add table public.visits;
  end if;
end
$$;
