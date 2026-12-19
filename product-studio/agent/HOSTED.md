# AI agent PDF export — hosted preview

Codex's export service (agent/api.py, agent/render.py) running as one Vercel function on the
preview only. Same request format and rules; the SQLite file and private folder are replaced by two
tables and one private bucket in a **separate, export-only Supabase project** (free), so the server's
key can never reach Hearing God data.

| Piece | Where |
| --- | --- |
| API (agent + owner endpoints, worker) | `server/agent/core.ts`, entry `api/agent.ts`, route `/api/agent/*` |
| Renderer (real headless Chromium) | `server/agent/render.ts` (port of render.py) |
| PDF checks (page count, page images, embedded fonts) | `server/agent/validate.ts` (PyMuPDF → pdf-lib) |
| Storage | `server/agent/store.ts` → `agent_export_keys`, `agent_export_jobs`, bucket `agent-exports` in the export-only project |
| Owner page | `/agent-access.html` on the preview |
| Agent instructions | `/api/agent/openapi.json` (source `agent/openapi.hosted.json`) |
| Export project schema | `agent/supabase/export-project.sql` (run once in the export-only project) |
| Tests | `tests/agent/api.test.ts` (rules), `tests/agent/e2e.test.ts` (real Chromium, both studios) |
| Live check | `agent/live-check.mjs` (against a deployed preview, fictional content, cleans up after itself) |

## How an agent uses it

1. Sydni opens `/agent-access.html` on the preview, signs in with her Product Studio account, adds
   projects and creates one key per agent (shown once; only its fingerprint is stored).
2. The agent sends `Authorization: Bearer dak_…` to `GET /projects`, `POST /exports`
   (1–66 items), then polls `GET /exports/{id}` every ~5 s.
3. A ready job has `download` (secret, one hour), `filename`, `pages`, page size, `sha256`.
   `GET download` redirects (302) to a two-minute signed link to the private file.
4. Failed jobs say `error` and `phase`; `POST /exports/{id}/retry` once within 24 h.

While the preview is behind Vercel login, an agent also sends `x-vercel-protection-bypass: <secret>`
(set on the dedicated **dove-agent-export** Vercel project only, so it opens nothing else).

## Both studios

- **Product Studio**: the built app (bundled with the function) opens the project, Export →
  Print / Save PDF, then Chromium's PDF printer: vector text, embedded fonts, trim + bleed from the
  saved print plan. `palette` = Product palette id or label; `arrangement` 1-based.
- **Journal Color Studio**: the live public page files (read only) plus a small bridge that picks the
  palette and arrangement, then the studio's own Whole book / Cover / Interior PDF buttons.
  `journal` and `part` required/optional as in openapi.json. All 66 built-in palettes work in every journal.

## Which projects agents can reach (and what is device-only)

| Data | Where it lives | How an agent gets it |
| --- | --- | --- |
| Product Studio project settings | Online (`product_studio_projects`, owner-only) | Owner page → "Add online project": read in Sydni's browser with her own sign-in, then uploaded as a snapshot. The server never reads this table. |
| Product Studio uploaded artwork | **This device only** (IndexedDB) | "Save private project file" on that device → owner page → "Add file" |
| Color Studio designs, custom palettes, uploads | **This device only** (localStorage + IndexedDB) | "Save private project file" (Color Studio → Export) → "Add file" |
| Cover Studio items | Online (`product-studio-artwork` bucket) | Not used by this API |

A snapshot never changes; edits need a new file and a new id. If an online project uses uploaded
artwork, the owner page warns that the online copy has no artwork and asks for the file instead.

## Google Drive (prepared, no Drive access granted)

Every ready job returns `filename`, `sha256` and `folder`
(`["Dove Expressions","Exports","<project>","<YYYY-MM-DD>"]`). Step 1, no new access: the agent
downloads the PDF and uploads it with **its own** Drive connection into that folder. Step 2, only if
Sydni approves later: a Google sign-in with the `drive.file` scope, which Google classes as
non-sensitive and which reaches only files this app creates, never the rest of her Drive. No
`drive` or `drive.readonly` scope, no paid Google service.

## Cost control (no paid services)

- 1 render at a time overall (database lock), 240 s per render, function stops at 300 s.
- 20 renders per day and 150 per 30 days across all keys; 66 items per request; 120 requests per
  minute per key, counted in the database (holds across server instances).
- Files over 100 MB are rejected; new renders stop above 300 MB of kept PDFs (the free plan's
  1 GB storage and 5 GB transfer are shared by every project in the organization).
- Links expire after 1 h. Expired PDFs are deleted on the next request of any kind (checked at most
  every 10 minutes); job history and activity are deleted after 7 days.
- No cron and no polling of the database: work only starts when an agent submits or checks a job.
- A second free Supabase project costs $0 (the free plan allows two active projects; paused ones do
  not count). It pauses after 7 quiet days; resuming in the dashboard is free.

## Isolation and security

| Threat | Control |
| --- | --- |
| Server key reads Hearing God or Product Studio data | The only secret key the function holds belongs to the export-only project, which contains no app data. The function refuses to start if pointed at the main project. Owner sign-in is checked with the main project's public key (`/auth/v1/user`), the same check any browser can make. |
| A leaked bypass opens other previews | The bypass is set on a dedicated Vercel project that deploys only this branch's export API, not on dove-product-studio. |
| Key in code or Git | Two Sensitive environment variables, Preview + branch `claude/agent-export-hosted` only, in the dedicated project. Production answers 404. |
| Browser reads export tables | RLS on, no policies, grants revoked from anon/authenticated; RPCs executable only by service_role. |
| Agent key theft | Keys are random 256-bit `dak_…`, stored only as SHA-256, scoped to listed projects, revocable (revoking cancels queued jobs and stops live links), 120 requests/minute. |
| One agent fetching another's PDF | Every job lookup, retry and download checks the job's owning key; link tokens are per job, 256-bit, constant-time compared, one hour, then a two-minute signed URL. Tested. |
| Renderer reaching the internet | Page requests answered from an allowlist (built Product Studio, Journal Color Studio files, Google Fonts); everything else blocked. |

Revocation, as actually measured on the live preview (Dec 19):
- Revoking a key immediately refuses that key (401) and immediately stops its `/files/...` download
  links (404). No new storage URL can be issued for its jobs.
- A signed storage URL **already issued** before the revoke keeps working until it expires: fetched
  2.6 s after issue, right after revoking, it returned the PDF (HTTP 200). At 125 s it returned
  HTTP 400 `InvalidJWT: "exp" claim timestamp check failed`. Supabase signs these URLs itself, so
  the export server cannot recall one; the exposure is capped at 120 seconds, and only for a URL
  that was already handed out. Possible hardening: delete the revoked agent's PDFs at revoke time,
  which would make even those URLs fail at once.

Audit note (Dec 19, read-only): in the main project several `dp_` tables are readable by any
signed-in user, and `dp_lesson_progress` allows any signed-in user to write rows for any lesson.
That is why a "signed-in service user" in the main project was rejected as not least-privilege.
Not changed; flagged for Sydni.

## Removing it

Delete the dedicated Vercel project, pause or delete the export-only Supabase project (or run the REMOVE section of `agent/supabase/export-project.sql`). The two `_preview` tables and bucket added to the main project on Dec 18 are no longer used; their removal SQL is in `supabase/migrations/20261218170328_agent_export_preview.sql` and waits for Sydni's approval.
