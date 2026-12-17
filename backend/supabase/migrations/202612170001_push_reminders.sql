-- Opt-in Expo reminders with an idempotent outbox. Apply after phase 1 schema.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  expo_push_token text not null unique check (expo_push_token ~ '^(Expo|Exponent)PushToken\[.+\]$'),
  platform text not null check (platform in ('ios','android')),
  shift_enabled boolean not null default false,
  break_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_devices_enabled_user_idx on public.push_devices(user_id) where shift_enabled or break_enabled;
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
revoke all on public.push_devices from public;
grant select,insert,update,delete on public.push_devices to service_role;

create table public.push_outbox (
  id bigint generated always as identity primary key,
  device_id uuid not null references public.push_devices(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_key text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz not null,
  status text not null default 'queued' check(status in ('queued','sending','sent')),
  attempts integer not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  unique(device_id,event_key)
);
create index push_outbox_due_idx on public.push_outbox(scheduled_at,id) where status='queued';
alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from anon, authenticated;
revoke all on public.push_outbox from public;
grant select,insert,update,delete on public.push_outbox to service_role;

create or replace function public.register_push_device(
  p_user_id uuid,p_token text,p_platform text,p_shift_enabled boolean,p_break_enabled boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare device_id uuid;
begin
  insert into public.push_devices(user_id,expo_push_token,platform,shift_enabled,break_enabled)
  values(p_user_id,p_token,p_platform,p_shift_enabled,p_break_enabled)
  on conflict(expo_push_token) do update set platform=excluded.platform,
    shift_enabled=excluded.shift_enabled,break_enabled=excluded.break_enabled,updated_at=now()
  where public.push_devices.user_id = excluded.user_id
  returning id into device_id;
  if device_id is null then
    raise exception 'Push token belongs to another account' using errcode='23505';
  end if;
  return device_id;
end; $$;

create or replace function public.enqueue_due_push_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; k integer;
begin
  update public.push_outbox set status='queued',claimed_at=null
    where status='sending' and claimed_at < now()-interval '5 minutes';
  insert into public.push_outbox(device_id,user_id,event_key,title,body,data,scheduled_at)
  select d.id,s.user_id,'shift:'||s.id,'Upcoming shift','Your shift starts in about 15 minutes.',
         jsonb_build_object('type','shift','shift_id',s.id),s.planned_start - interval '15 minutes'
  from public.shifts s join public.push_devices d on d.user_id=s.user_id and d.shift_enabled
  where s.cancelled_at is null and s.planned_start > p_now and s.planned_start <= p_now + interval '15 minutes'
  on conflict(device_id,event_key) do update
    set scheduled_at=excluded.scheduled_at, status='queued', attempts=0, sent_at=null
    where public.push_outbox.scheduled_at<>excluded.scheduled_at and public.push_outbox.status<>'sending';
  get diagnostics n = row_count;

  insert into public.push_outbox(device_id,user_id,event_key,title,body,data,scheduled_at)
  select d.id,e.user_id,'break:'||e.id,'Break time','You have reached your required break threshold.',
         jsonb_build_object('type','break','entry_id',e.id),p_now
  from public.time_entries e join public.push_devices d on d.user_id=e.user_id and d.break_enabled
  where e.clock_out is null
    and exists (
      select 1 from public.break_rules r
      where extract(epoch from (p_now-e.clock_in))
        - coalesce((select sum(extract(epoch from (b.end_at-b.start_at)))
                    from public.breaks b where b.time_entry_id=e.id and b.end_at is not null),0) >= r.min_work_minutes*60
        and coalesce((select sum(extract(epoch from (b.end_at-b.start_at)))
                      from public.breaks b where b.time_entry_id=e.id and b.end_at is not null),0) < r.required_break_minutes*60
    )
    and not exists (select 1 from public.breaks b where b.time_entry_id=e.id and b.end_at is null)
  on conflict(device_id,event_key) do nothing;
  get diagnostics k = row_count;
  n := n + k;
  return n;
end; $$;

create or replace function public.claim_due_push_notifications(p_limit integer default 100)
returns table(id bigint, device_id uuid, expo_push_token text, title text, body text, data jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  return query with due as (
    select o.id from public.push_outbox o
    join public.push_devices d on d.id=o.device_id
    where o.status='queued' and o.scheduled_at <= now()
      and ((o.event_key like 'shift:%' and d.shift_enabled and exists (
            select 1 from public.shifts s where s.id=substring(o.event_key from 7)::uuid
              and s.user_id=o.user_id and s.cancelled_at is null and s.planned_start>now()
              and o.scheduled_at=s.planned_start-interval '15 minutes'))
        or (o.event_key like 'break:%' and d.break_enabled and exists (
            select 1 from public.time_entries e where e.id=substring(o.event_key from 7)::uuid and e.user_id=o.user_id and e.clock_out is null
              and not exists(select 1 from public.breaks b where b.time_entry_id=e.id and b.end_at is null)
              and exists(select 1 from public.break_rules r where
                coalesce((select sum(extract(epoch from (b.end_at-b.start_at))) from public.breaks b
                  where b.time_entry_id=e.id),0) < r.required_break_minutes*60))))
    order by o.scheduled_at,o.id for update of o skip locked limit greatest(1,least(p_limit,500))
  ), claimed as (
    update public.push_outbox o set status='sending',claimed_at=now(),attempts=o.attempts+1
    from due where o.id=due.id returning o.*
  )
  select c.id,c.device_id,d.expo_push_token,c.title,c.body,c.data
  from claimed c join public.push_devices d on d.id=c.device_id;
end; $$;

create or replace function public.finish_push_notification(p_id bigint,p_sent boolean)
returns void language sql security definer set search_path = '' as $$
  update public.push_outbox as o set status=case when p_sent then 'sent' else 'queued' end,
    sent_at=case when p_sent then now() else null end, claimed_at=null where o.id=p_id and o.status='sending';
$$;

revoke all on function public.enqueue_due_push_notifications(timestamptz) from public,anon,authenticated;
revoke all on function public.register_push_device(uuid,text,text,boolean,boolean) from public,anon,authenticated;
revoke all on function public.claim_due_push_notifications(integer) from public,anon,authenticated;
revoke all on function public.finish_push_notification(bigint,boolean) from public,anon,authenticated;
grant execute on function public.enqueue_due_push_notifications(timestamptz) to service_role;
grant execute on function public.register_push_device(uuid,text,text,boolean,boolean) to service_role;
grant execute on function public.claim_due_push_notifications(integer) to service_role;
grant execute on function public.finish_push_notification(bigint,boolean) to service_role;
