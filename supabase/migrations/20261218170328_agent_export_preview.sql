-- AI agent PDF export API, PREVIEW ONLY (approved by Sydni, 2026-12-18). Applied to "Dove Expressions App 2".
-- Additive: no existing table, policy or setting changes. Only the preview server function, with its own
-- Supabase secret key, reads or writes these; browsers cannot (RLS on, no policies, grants revoked).
create table if not exists public.agent_export_keys_preview (
  hash text primary key,                         -- sha256 of the key; the key itself is never stored ('owner:<user id>' for owner sign-in)
  label text not null,
  role text not null default 'agent' check (role in ('agent', 'owner')),
  projects jsonb not null default '[]'::jsonb,    -- snapshot ids this key may export (owner keys: unused)
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create table if not exists public.agent_export_jobs_preview (
  id text primary key,
  kind text not null check (kind in ('job', 'event', 'snapshot')),
  agent text references public.agent_export_keys_preview(hash),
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
create index if not exists agent_export_jobs_preview_queue on public.agent_export_jobs_preview (kind, status, created_at);
create index if not exists agent_export_jobs_preview_agent on public.agent_export_jobs_preview (agent, created_at);
alter table public.agent_export_keys_preview enable row level security;
alter table public.agent_export_jobs_preview enable row level security;
revoke all on public.agent_export_keys_preview, public.agent_export_jobs_preview from anon, authenticated;

-- One export at a time: marks stalled renders failed, then claims the oldest queued job of a key that is not revoked.
create or replace function public.agent_export_claim_preview(stale_seconds int default 360)
returns setof public.agent_export_jobs_preview
language plpgsql security invoker set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('agent_export_claim_preview'));
  update agent_export_jobs_preview set status = 'failed', result = jsonb_build_object('error', 'Timeout', 'phase', status), updated_at = now()
    where kind = 'job' and status in ('loading', 'preparing', 'printing', 'validating') and updated_at < now() - make_interval(secs => stale_seconds);
  if exists (select 1 from agent_export_jobs_preview where kind = 'job' and status in ('loading', 'preparing', 'printing', 'validating')) then return; end if;
  return query
    update agent_export_jobs_preview set status = 'loading', started_at = now(), updated_at = now()
    where id = (select j.id from agent_export_jobs_preview j join agent_export_keys_preview k on k.hash = j.agent
                where j.kind = 'job' and j.status = 'queued' and not k.revoked order by j.created_at, j.position limit 1)
    returning *;
end $$;
revoke all on function public.agent_export_claim_preview(int) from public, anon, authenticated;

-- Private bucket: snapshots/ (owner uploads) and exports/ (finished PDFs). No client policies: server only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agent-exports-preview', 'agent-exports-preview', false, 104857600, array['application/pdf', 'application/json'])
on conflict (id) do nothing;

-- DOWN (to remove everything this added; empty the bucket first in the dashboard or via the storage API):
--   drop function if exists public.agent_export_claim_preview(int);
--   drop table if exists public.agent_export_jobs_preview;
--   drop table if exists public.agent_export_keys_preview;
--   delete from storage.buckets where id = 'agent-exports-preview';
