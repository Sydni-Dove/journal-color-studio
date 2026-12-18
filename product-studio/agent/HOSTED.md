# AI agent PDF export — hosted preview

Codex's export service (agent/api.py, agent/render.py) running as one Vercel function on the
**Product Studio preview** only. Same request format, rules and limits; the SQLite file and
private folder are replaced by two preview tables and one private bucket in Supabase.

| Piece | Where |
| --- | --- |
| API (agent + owner endpoints, worker) | `server/agent/core.ts`, entry `api/agent.ts`, route `/api/agent/*` |
| Renderer (real headless Chromium) | `server/agent/render.ts` (port of render.py) |
| PDF checks (page count, page images, embedded fonts) | `server/agent/validate.ts` (PyMuPDF → pdf-lib) |
| Storage | `server/agent/store.ts` → `agent_export_keys_preview`, `agent_export_jobs_preview`, bucket `agent-exports-preview` |
| Owner page | `/agent-access.html` on the preview |
| Agent instructions | `/api/agent/openapi.json` (source `agent/openapi.hosted.json`) |
| Migration | `supabase/migrations/20261218170000_agent_export_preview.sql` (repo root) |
| Tests | `tests/agent/api.test.ts` (rules), `tests/agent/e2e.test.ts` (real Chromium, both studios) |

## How an agent uses it

1. Sydni opens `/agent-access.html` on the preview, signs in with her Product Studio account, adds
   projects and creates one key per agent (shown once; only its fingerprint is stored).
2. The agent sends `Authorization: Bearer dak_…` to `GET /projects`, `POST /exports`
   (1–66 items), then polls `GET /exports/{id}` every ~5 s.
3. A ready job has `download` (secret, one hour), `filename`, `pages`, page size, `sha256`.
   `GET download` redirects (302) to a two-minute signed link to the private file.
4. Failed jobs say `error` and `phase`; `POST /exports/{id}/retry` once within 24 h.

While the preview is behind Vercel login, an agent also sends `x-vercel-protection-bypass: <secret>`
(Vercel → Project → Settings → Deployment Protection → Protection Bypass for Automation).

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
| Product Studio project settings | Online (`product_studio_projects`, owner-only) | Owner page → "Add online project" (server checks the row is Sydni's) |
| Product Studio uploaded artwork | **This device only** (IndexedDB) | "Save private project file" on that device → owner page → "Add file" |
| Color Studio designs, custom palettes, uploads | **This device only** (localStorage + IndexedDB) | "Save private project file" (Color Studio → Export) → "Add file" |
| Cover Studio items | Online (`product-studio-artwork` bucket) | Not used by this API |

A snapshot never changes; edits need a new file and a new id. If an online project uses uploaded
artwork, the owner page warns that the online copy has no artwork and asks for the file instead.

## Google Drive, folders and file naming (designed, not built)

No Drive connection exists yet (it would need Sydni's approval of a Google sign-in). The API is
ready for it: every job returns a stable `filename` and `sha256`, and a batch id groups one request.
The planned shape: an owner setting "Save finished PDFs to Google Drive", folder
`Dove Expressions/Exports/<project>/<YYYY-MM-DD>/`, file `<filename>`; the worker would upload after
validation and record the Drive file id in the job result. Until then an agent saves the file
itself under `filename` (agent/client.py does this, never overwriting).

## Cost control (no paid services)

- 1 render at a time overall (database lock), 240 s per render, function stops at 300 s.
- 100 renders per rolling day across all keys; 66 items per request; 120 requests per minute per key
  (per server instance).
- Files over 100 MB are rejected; new renders stop above ~1 GB of live files.
- Links expire after 1 h; expired files are deleted on the next run; job history and activity
  are deleted after 7 days. Snapshots stay until removed on the owner page.
- No cron and no background polling: work only starts when an agent submits or checks a job.
- Uses only the existing Supabase project (free tier) and the Vercel preview function.

## Isolation and security

- The function answers 404 on production (`VERCEL_ENV=production`) and 503 until the preview has
  `SUPABASE_SECRET_KEY` (Preview environment only). No key is in code, Git or the browser.
- Tables have row level security on and no policies: browsers (publishable key) cannot read them.
  Only the server's secret key can. Nothing existing was changed.
- Agent keys: random 256-bit, stored as SHA-256, scoped to listed projects, revocable by label
  (revoking cancels queued jobs and kills live links). Owner endpoints accept only Sydni's signed-in
  session (listed as an owner) or an owner key.
- Every job is checked against the key that made it; download links are 256-bit random, compared in
  constant time, expire in an hour and redirect to two-minute signed storage links.
- Rendering: each page request is answered from an allowlist (built Product Studio files, Journal
  Color Studio page files, Google Fonts); everything else is blocked.
- Activity log: queued, stages, ready/failed, downloads, grants, revokes, snapshots (owner page).

## Removing it

Delete the function (`api/agent.ts`, `server/agent`) and run the down section of the migration.
