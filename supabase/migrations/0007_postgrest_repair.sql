-- Defensive repair for persistent PGRST002 on hosted projects.

-- Ensure common API roles exist and have baseline schema usage.
grant usage on schema public to anon, authenticated, service_role, authenticator;
grant usage on schema storage to anon, authenticated, service_role, authenticator;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'graphql_public') then
    execute 'grant usage on schema graphql_public to anon, authenticated, service_role, authenticator';
  end if;
end
$$;

-- PostgREST introspection reads from pg_catalog; missing grants can break schema cache loading.
grant usage on schema pg_catalog to anon, authenticated, service_role, authenticator;
grant select on all tables in schema pg_catalog to anon, authenticated, service_role, authenticator;

-- Keep REST role settings sane in case they were changed.
alter role authenticator set pgrst.db_anon_role = 'anon';
alter role authenticator set pgrst.db_schemas = 'public,storage,graphql_public';

-- Force reload of PostgREST config and schema cache.
notify pgrst, 'reload config';
notify pgrst, 'reload schema';