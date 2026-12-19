# Cleanup plan: Dec 18 preview objects in "Dove Expressions App 2"

**Status:** planned only. Nothing is removed until the replacement (`dove-agent-export`) passes the live
check and Sydni approves this cleanup.

## What is there (read-only check, Dec 19)

| Object | Kind | Contents |
| --- | --- | --- |
| `public.agent_export_keys_preview` | table | 1 row: Sydni's owner marker (`owner:<her user id>`); no agent keys |
| `public.agent_export_jobs_preview` | table | 0 rows |
| `public.agent_export_claim_preview(int)` | function | none |
| `agent-exports-preview` | private storage bucket | 0 files |
| migration `20261218170328 agent_export_preview` | migration history row | the record of the Dec 18 change |

Nothing else depends on them: no policies, no views, no foreign keys from other tables, no storage
policies, and no Vercel project holds a key for them (no environment variables in dove-product-studio).
No app code on `main` uses them. Only the `claude/agent-export-hosted` branch did, and it now uses
the export-only project instead.

## Preconditions (all must hold)

1. The `dove-agent-export` live check passed (`agent/live-check.mjs`, all PASS).
2. Sydni approves this cleanup in her own words.
3. A fresh read-only re-check returns the same counts as above (0 jobs, 0 files, 1 owner row).

## Steps

1. Re-check:
   ```sql
   select (select count(*) from public.agent_export_keys_preview) keys,
          (select count(*) from public.agent_export_jobs_preview) jobs,
          (select count(*) from storage.objects where bucket_id = 'agent-exports-preview') files;
   ```
2. Remove the database objects, as one migration named `agent_export_preview_remove`:
   ```sql
   drop function if exists public.agent_export_claim_preview(int);
   drop table if exists public.agent_export_jobs_preview;
   drop table if exists public.agent_export_keys_preview;
   ```
3. Delete the empty bucket `agent-exports-preview`:
   - in the dashboard: Storage → agent-exports-preview → Delete bucket;
   - or with the storage API.

   Supabase blocks direct SQL deletes on storage tables.
4. Verify that the 3 objects are gone, then run the Supabase security advisor and compare it with before.
   Confirm that Hearing God sign-in and Product Studio online saving still work. They never used these objects.
5. Update HANDOFF.md.

The Dec 18 migration file stays in the repo as history; the removal migration records the change.

## Undo

Re-running `supabase/migrations/20261218170328_agent_export_preview.sql` recreates the empty objects.
No data would be lost: the tables hold only the owner marker, which also exists in the new project.
