-- Run after the migration. Raises on missing tables, policies, indexes, or unsafe grants.
do $$
declare
  required text[] := array['profiles','shifts','time_entries','breaks','break_rules'];
  t text;
begin
  foreach t in array required loop
    if to_regclass('public.' || t) is null then raise exception 'missing table public.%', t; end if;
    if not (select relrowsecurity from pg_class where oid = to_regclass('public.' || t)) then
      raise exception 'RLS is disabled on public.%', t;
    end if;
  end loop;
  if to_regclass('public.time_entries_one_open_per_user') is null or
     to_regclass('public.breaks_one_open_per_entry') is null then
    raise exception 'missing one-open partial indexes';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='shifts' and column_name='planned_start') or
     not exists (select 1 from information_schema.columns where table_schema='public' and table_name='shifts' and column_name='planned_end') or
     not exists (select 1 from information_schema.columns where table_schema='public' and table_name='time_entries' and column_name='clock_in') or
     not exists (select 1 from information_schema.columns where table_schema='public' and table_name='time_entries' and column_name='clock_out') then
    raise exception 'contract timestamp column names do not match';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='time_entries' and column_name='shift_id' and is_nullable='YES') then
    raise exception 'time_entries.shift_id must be non-null';
  end if;
  if has_table_privilege('authenticated', 'public.time_entries', 'INSERT') or
     has_table_privilege('authenticated', 'public.time_entries', 'UPDATE') or
     has_table_privilege('authenticated', 'public.profiles', 'UPDATE') then
    raise exception 'authenticated role has unsafe direct write grants';
  end if;
  if not exists (select 1 from public.break_rules where min_work_minutes=360 and required_break_minutes=30) then
    raise exception 'expected example break rule is missing';
  end if;
end $$;

-- Manual token checks (run through Supabase/PostgREST with real JWTs):
-- 1) Employee A sees own profile/entries only; employee B's UUID yields zero rows.
-- 2) auth.jwt()->'app_metadata'->>'app_role' = employee cannot read other employees.
-- 3) admin/manager trusted app_metadata can read roster and team records.
-- 4) authenticated INSERT/UPDATE/DELETE to these tables is denied; anon reads are denied.
-- 5) Signup with user_metadata.role='admin' and app_metadata.app_role='admin' still
--    produces an employee profile and employee app_metadata claim.
