-- Phase 1 time tracker schema. Apply to Supabase (auth schema required).
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  role text not null default 'employee' check (role in ('employee', 'admin', 'manager')),
  weekly_target_hours numeric(5,2) not null default 40 check (weekly_target_hours between 0 and 168),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  planned_start timestamptz not null,
  planned_end timestamptz not null,
  location text not null check (length(btrim(location)) between 1 and 200),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  check (planned_end > planned_start),
  unique (id, user_id)
);
create index shifts_user_start_idx on public.shifts(user_id, planned_start);

create table public.break_rules (
  id uuid primary key default gen_random_uuid(),
  min_work_minutes integer not null check (min_work_minutes > 0),
  required_break_minutes integer not null check (required_break_minutes > 0),
  created_at timestamptz not null default now(),
  unique (min_work_minutes)
);
insert into public.break_rules(min_work_minutes, required_break_minutes) values (360, 30);

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  shift_id uuid not null,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  status text not null default 'pending' check (status in ('pending', 'approved', 'corrected')),
  corrected_by uuid references public.profiles(id) on delete restrict,
  correction_note text,
  created_at timestamptz not null default now(),
  check (clock_out is null or clock_out > clock_in),
  check ((corrected_by is null) = (correction_note is null)),
  check (status <> 'corrected' or corrected_by is not null),
  check (status <> 'pending' or corrected_by is null),
  check (correction_note is null or (length(btrim(correction_note)) between 1 and 200 and correction_note = btrim(correction_note))),
  check (clock_out is not null or status = 'pending'),
  foreign key (shift_id, user_id) references public.shifts(id, user_id) on delete restrict
);
create unique index time_entries_one_open_per_user on public.time_entries(user_id) where clock_out is null;
create index time_entries_user_clock_in_idx on public.time_entries(user_id, clock_in desc);
create index time_entries_shift_idx on public.time_entries(shift_id);

create table public.breaks (
  id uuid primary key default gen_random_uuid(),
  time_entry_id uuid not null references public.time_entries(id) on delete cascade,
  start_at timestamptz not null default now(),
  end_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_at is null or end_at > start_at)
);
create unique index breaks_one_open_per_entry on public.breaks(time_entry_id) where end_at is null;
create index breaks_entry_start_idx on public.breaks(time_entry_id, start_at);

-- Auth signup always provisions an employee. Caller-supplied role/app metadata is ignored.
create or replace function public.provision_time_tracker_employee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
begin
  new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('app_role', 'employee');
  return new;
end;
$$;
revoke all on function public.provision_time_tracker_employee() from public, anon, authenticated;
create trigger on_auth_user_created_time_tracker
  before insert on auth.users
  for each row execute function public.provision_time_tracker_employee();

create or replace function public.create_time_tracker_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  supplied_name text;
begin
  supplied_name := nullif(btrim(new.raw_user_meta_data ->> 'name'), '');
  insert into public.profiles(id, name, role)
  values (new.id, coalesce(supplied_name, split_part(new.email, '@', 1), 'Employee'), 'employee');
  return new;
end;
$$;
revoke all on function public.create_time_tracker_profile() from public, anon, authenticated;
create trigger on_auth_user_profile_created_time_tracker
  after insert on auth.users
  for each row execute function public.create_time_tracker_profile();

-- Keep the app role claim and profile mirror aligned on trusted auth metadata changes.
create or replace function public.sync_time_tracker_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  trusted_role text;
begin
  trusted_role := coalesce(new.raw_app_meta_data ->> 'app_role', 'employee');
  if trusted_role not in ('employee', 'admin', 'manager') then
    raise exception 'invalid app_role';
  end if;
  new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('app_role', trusted_role);
  update public.profiles set role = trusted_role, updated_at = now() where id = new.id;
  return new;
end;
$$;
revoke all on function public.sync_time_tracker_role() from public, anon, authenticated;
create trigger on_auth_user_role_changed_time_tracker
  before update of raw_app_meta_data on auth.users
  for each row when (old.raw_app_meta_data is distinct from new.raw_app_meta_data)
  execute function public.sync_time_tracker_role();

alter table public.profiles enable row level security;
alter table public.shifts enable row level security;
alter table public.time_entries enable row level security;
alter table public.breaks enable row level security;
alter table public.break_rules enable row level security;

-- Read policies only. Lifecycle and admin writes will be added through trusted backend/RPC work.
create policy profiles_read_self_or_staff on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'app_role') in ('admin', 'manager'));
create policy shifts_read_owner_or_staff on public.shifts for select to authenticated
  using (user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'app_role') in ('admin', 'manager'));
create policy entries_read_owner_or_staff on public.time_entries for select to authenticated
  using (user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'app_role') in ('admin', 'manager'));
create policy breaks_read_owner_or_staff on public.breaks for select to authenticated
  using (exists (select 1 from public.time_entries e where e.id = time_entry_id and
    (e.user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'app_role') in ('admin', 'manager'))));
create policy break_rules_read_authenticated on public.break_rules for select to authenticated using (true);

revoke all on public.profiles, public.shifts, public.time_entries, public.breaks, public.break_rules from anon, authenticated;
grant select on public.profiles, public.shifts, public.time_entries, public.breaks, public.break_rules to authenticated;
