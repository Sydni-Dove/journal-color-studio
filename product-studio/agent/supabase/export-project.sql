-- AI agent PDF export API: schema for the SEPARATE, export-only Supabase project (not "Dove Expressions App 2").
-- Run once in that project's SQL editor. Nothing here touches Hearing God, Product Studio or any existing data:
-- this project holds only agent keys (hashed), export jobs, owner snapshots and finished PDFs.
-- Its secret key therefore cannot reach any Hearing God table, because those tables are not in this database.
-- Browsers cannot read anything here (RLS on, no policies, grants revoked); only the export server function can.
create table if not exists public.agent_export_keys (
  hash text primary key,                         -- sha256 of the key; the key itself is never stored ('owner:<user id>' for owner sign-in)
  label text not null,
  role text not null default 'agent' check (role in ('agent', 'owner')),
  projects jsonb not null default '[]'::jsonb,    -- snapshot ids this key may export (owner keys: unused)
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  minute_start timestamptz,                      -- per-key request count for the current minute (rate limit shared by every server instance)
  minute_count int not null default 0
);
create table if not exists public.agent_export_jobs (
  id text primary key,
  kind text not null check (kind in ('job', 'event', 'snapshot')),
  agent text references public.agent_export_keys(hash),
  batch text,
  position int,
  spec jsonb,
  status text,
  attempt int not null default 1,
  result jsonb,
  token text,
  expires_at timestamptz,
  event text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists agent_export_jobs_queue on public.agent_export_jobs (kind, status, created_at);
create index if not exists agent_export_jobs_agent on public.agent_export_jobs (agent, created_at);
alter table public.agent_export_keys enable row level security;
alter table public.agent_export_jobs enable row level security;
revoke all on public.agent_export_keys, public.agent_export_jobs from anon, authenticated;
grant select, insert, update, delete on public.agent_export_keys, public.agent_export_jobs to service_role;

-- One export at a time: marks stalled renders failed, then claims the oldest queued job of a key that is not revoked.
create or replace function public.agent_export_claim(stale_seconds int default 360)
returns setof public.agent_export_jobs
language plpgsql security invoker set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('agent_export_claim'));
  update agent_export_jobs set status = 'failed', result = jsonb_build_object('error', 'Timeout', 'phase', status), updated_at = now()
    where kind = 'job' and status in ('loading', 'preparing', 'printing', 'validating') and updated_at < now() - make_interval(secs => stale_seconds);
  if exists (select 1 from agent_export_jobs where kind = 'job' and status in ('loading', 'preparing', 'printing', 'validating')) then return; end if;
  return query
    update agent_export_jobs set status = 'loading', started_at = now(), updated_at = now()
    where id = (select j.id from agent_export_jobs j join agent_export_keys k on k.hash = j.agent
                where j.kind = 'job' and j.status = 'queued' and not k.revoked order by j.created_at, j.position limit 1)
    returning *;
end $$;
revoke all on function public.agent_export_claim(int) from public, anon, authenticated;

-- Counts one request for a key in the current minute and returns the count (the server refuses above 120).
create or replace function public.agent_export_hit(key_hash text)
returns int
language sql security invoker set search_path = public as $$
  update agent_export_keys set
    minute_count = case when minute_start = date_trunc('minute', now()) then minute_count + 1 else 1 end,
    minute_start = date_trunc('minute', now()),
    last_used_at = now()
  where hash = key_hash
  returning minute_count;
$$;
revoke all on function public.agent_export_hit(text) from public, anon, authenticated;
grant execute on function public.agent_export_hit(text), public.agent_export_claim(int) to service_role;

-- Private bucket: snapshots/ (owner uploads) and exports/ (finished PDFs). No client policies: server only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agent-exports', 'agent-exports', false, 104857600, array['application/pdf', 'application/json'])
on conflict (id) do nothing;


-- Owner sign-in: Sydni signs in on the owner page with her normal Hearing God account; the export server checks
-- that session against the main project's public sign-in endpoint and then looks up this row.
-- Replace <SYDNI_USER_ID> with her user id (shown in the main project under Authentication > Users).
insert into public.agent_export_keys (hash, label, role) values ('owner:<SYDNI_USER_ID>', 'sydni', 'owner')
on conflict (hash) do nothing;

-- REMOVE (everything above; empty the bucket first under Storage):
--   drop function if exists public.agent_export_hit(text);
--   drop function if exists public.agent_export_claim(int);
--   drop table if exists public.agent_export_jobs;
--   drop table if exists public.agent_export_keys;
--   delete from storage.buckets where id = 'agent-exports';
