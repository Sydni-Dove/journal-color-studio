# Dove agent PDF preview

This branch combines the Product Studio print-ready and Color Studio palette previews. It adds a **local, single-owner** export service. The Vercel sites only build the studio interfaces. They do not start this Python worker. No production migrations, Supabase resources, subscriptions or external agent connections are required for the test.

## Private projects

In the studio where the design was saved, choose **Save private project file** under Export (Product Studio uses the Print / Save PDF dialog). A new preview hostname has different browser storage. It cannot see another site's saved work. A file is a snapshot, including original uploaded artwork for Product Studio or the current Color Studio settings, saved looks, palettes and their referenced uploads. Review before sharing. Keep these files, keys, the database and results outside Git and web roots. Only import your own trusted files. Subsequent edits require a fresh file and ID. The original 2027 planner interior must be available separately. Do not add private source PDFs to the repository.

## Local setup and verification

Use Python 3.12, Node 22+, Chromium, Google Fonts access and a private, non-root Linux account. From product-studio:

```sh
npm ci
npm run build
node_modules/.bin/vite-node tests/browser/sample.ts > /tmp/dove-fictional.json
cd agent
python -m venv ~/.dove-venv
. ~/.dove-venv/bin/activate
python -m pip install -r requirements.txt
mkdir -p ~/dove-examples
python smoke.py /tmp/dove-fictional.json ~/dove-examples
```

Set CHROMIUM_PATH if Chromium is outside /usr/bin. The test uses a temporary SQLite database, real headless Chromium and in-process HTTP requests. It checks both apps, PDF checksums, output size, page count, project grants, job isolation, expiry and revocation. It uses no real customer data. Refresh catalog.json with `../node_modules/.bin/vite-node catalog.ts >catalog.json` after Product palette changes. Refresh openapi.json with `python api.py schema >openapi.json`.

## Owner operations

From this directory set DOVE_PREVIEW_DIR to a private persistent directory outside the repository (default ~/.dove-preview). The single process uses two SQLite tables, a private filesystem directory and activity.jsonl. The owner grants access by immutable snapshot ID. Use a different label per integration. Store the one-time key in an agent's secret manager, never in a prompt, frontend or log.

```sh
python api.py import planner ~/private/planner-private.json
python api.py import colors ~/private/prayer-private.json
python api.py grant my-agent planner colors
python -m uvicorn api:app --host 127.0.0.1 --port 8765 --workers 1 --no-access-log
# To disable all keys with this label, including outstanding links
python api.py revoke my-agent
```

Keep the service loopback-only. Before hosting, provision an isolated durable preview worker, sandbox the browser with OS/network restrictions, terminate TLS, suppress URL logging, cap request sizes and resource use at ingress, and verify the integration's secure key storage. This preview does not provide a public endpoint, multi-tenant accounts, live sync or Drive upload. No credentials are included. Retain and rotate the local activity log as appropriate.

## Agent contract

See openapi.json. Send Authorization Bearer credentials to GET /projects and POST /exports. Example body:

```json
{"items":[{"project":"planner"},{"project":"colors","journal":"prayer","palette":"Berry Pink","arrangement":1,"part":"cover"}]}
```

Jobs come back in request order. Poll GET /exports/{jid} every few seconds, spacing requests across batches. A ready job returns a relative download path, filename, Unix expiration time, page count, first-page dimensions in points and SHA-256. GET the path on the same origin within one hour, treat it as a secret and verify the checksum. Use the filename for downstream storage. Failed items include phase and error type. POST /exports/{jid}/retry once within 24 hours. Unknown Color palette names or arrangements fail at render time. Product uses its own palette IDs or labels and saved print defaults. An explicit palette resets Product color overrides. Arrangements are one-based. Color uses journal codes from the schema and its own palette names. Product prints through Chromium with embedded fonts. Color uses the existing raster PDF engine, including its original resolution limits.

One concurrent render, 240 seconds per job, 66 items per request, 100 render attempts per rolling day, 120 authenticated requests per key per minute. Budget for up to 100 MiB per output and roughly 1 GiB of active files. Cleanup runs between jobs while the service is running. Job history expires after seven days. Links expire individually, so collect completed jobs throughout large batches.

For a local agent, save the example JSON as a batch file and run `python client.py ~/private/batch.json ~/private/results`. Supply DOVE_AGENT_KEY via a secret manager or the hidden interactive prompt. The client polls each job and saves verified files without overwriting existing files.
