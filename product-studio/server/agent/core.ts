/**
 * AI agent PDF export API — the hosted (Vercel preview) version of Codex's agent/api.py.
 * Same request format, rules and limits; state lives in the Store (Supabase preview tables +
 * private bucket) instead of SQLite and a folder, and the single "worker" runs inside requests.
 *
 * Agents (Bearer agent key):  GET /projects · POST /exports · GET /exports/{id} · POST /exports/{id}/retry
 * Anyone with a live link:    GET /files/{id}/{token}   (one-hour capability link → private file)
 * Owner (owner key or Sydni's signed-in Product Studio session):
 *   GET/POST /owner/snapshots · POST /owner/snapshots/{id}/commit · DELETE /owner/snapshots/{id}
 *   GET/POST /owner/keys · POST /owner/keys/revoke · GET /owner/activity
 *
 * Least privilege: the Store is an ISOLATED export database (its own Supabase project). This server
 * holds no key to the Hearing God / Product Studio project; it only asks that project's public auth
 * endpoint "whose session is this?" for the owner page. Online Product Studio projects are read in
 * Sydni's browser with her own session and uploaded like a file.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { render, RenderError, type RenderOptions } from "./render.js";
import { validatePdf, InvalidPdf } from "./validate.js";
import type { Job, Key, Snapshot, Spec, Store, Studio } from "./store.js";

/** Product Studio palettes (agent/catalog.json, refreshed with agent/catalog.ts). */
const catalog = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "agent", "catalog.json"), "utf8")) as { id: string; name: string; count: number; white: number }[];

export const LIMITS = {
  itemsPerRequest: 66,
  /** Shared free quotas (Supabase org storage/egress, Vercel Hobby compute) — keep these small. */
  rendersPerDay: 20,
  rendersPerMonth: 150,
  requestsPerMinute: 120,
  renderSeconds: 240,
  /** A render still "running" after this long is marked failed (the function itself stops at 300 s). */
  staleSeconds: 330,
  fileBytes: 100 * 1024 ** 2,
  activeBytes: 300 * 1024 ** 2,
  snapshotBytes: 100 * 1024 ** 2,
  linkSeconds: 3600,
  retryWithinSeconds: 86400,
  historyDays: 7,
  /** After this long in one invocation, finish the current job but start no other (agents' polling starts the next). */
  claimWindowMs: 40_000,
  /** Expired files are deleted on the next request at most this often (no background jobs). */
  cleanupEveryMs: 10 * 60_000,
};
const JOURNALS = ["dream", "prayer", "warrior", "warring", "mwg", "mwg:planner2027", "jg"];
const PARTS = ["whole", "cover", "interior"] as const;
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const JOB_ID = /^[0-9a-f]{32}$/;

export type Deps = {
  store: Store;
  /** Runs work after the response is sent (Vercel waitUntil). */
  background: (p: Promise<unknown>) => void;
  renderOptions: () => Omit<RenderOptions, "stage" | "signal">;
  /** Absolute base for links in responses, e.g. https://…/api/agent */
  base: string;
};

type Who = { kind: "agent"; key: Key } | { kind: "owner"; id: string };

class Http extends Error { constructor(public status: number, message: string) { super(message); } }

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

export const sha256 = async (s: string) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).toString("hex");
const hex = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");
const urlsafe = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("base64url");
const iso = (t = Date.now()) => new Date(t).toISOString();
const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
};

export function filename(s: Spec, id: string) {
  const label = [s.project, s.journal, s.palette, s.arrangement, s.part].map(v => String(v ?? "")).join("-");
  return label.replace(/[^A-Za-z0-9]+/g, "-").slice(0, 145) + "-" + id.slice(0, 8) + ".pdf";
}

/** Per-key request limit, counted in the database so every server instance shares it. */
async function rate(store: Store, hash: string) {
  const n = await store.hit(hash);
  if (n > LIMITS.requestsPerMinute) throw new Http(429, `Limit ${LIMITS.requestsPerMinute} requests per minute`);
}

async function who(req: Request, store: Store, owner: boolean): Promise<Who> {
  const auth = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(\S{20,4096})$/.exec(auth);
  if (!m) throw new Http(401, "Send Authorization: Bearer <key>");
  const hash = await sha256(m[1]);
  const key = await store.key(hash);
  if (key && !key.revoked) {
    await rate(store, hash);
    if (owner && key.role !== "owner") throw new Http(403, "Owner access only");
    if (!owner && key.role !== "agent") throw new Http(403, "Use an agent key");
    void store.touch(hash).catch(() => {});
    return key.role === "owner" ? { kind: "owner", id: hash } : { kind: "agent", key };
  }
  if (owner && m[1].split(".").length === 3) {
    // Sydni's own signed-in Product Studio session (Supabase), allowed only if listed as an owner.
    const account = await store.account(m[1]);
    const row = account ? await store.key("owner:" + account) : null;
    if (row && !row.revoked && row.role === "owner") { await rate(store, row.hash); return { kind: "owner", id: "owner:" + account }; }
  }
  throw new Http(401, "Invalid or revoked key");
}

// ---------- validation ----------
function parseBatch(body: unknown): Spec[] {
  const b = body as { items?: unknown };
  if (!b || typeof b !== "object" || Object.keys(b).some(k => k !== "items") || !Array.isArray(b.items)) throw new Http(422, 'Send {"items":[…]}');
  if (b.items.length < 1 || b.items.length > LIMITS.itemsPerRequest) throw new Http(422, `1 to ${LIMITS.itemsPerRequest} items per request`);
  return b.items.map((raw, i) => {
    const it = raw as Record<string, unknown>;
    const bad = (m: string) => new Http(422, `Item ${i + 1}: ${m}`);
    if (!it || typeof it !== "object") throw bad("must be an object");
    const extra = Object.keys(it).filter(k => !["project", "journal", "part", "palette", "arrangement"].includes(k));
    if (extra.length) throw bad("unknown field " + extra[0]);
    if (typeof it.project !== "string" || !it.project.length || it.project.length > 160) throw bad("project is required");
    if (it.journal != null && !JOURNALS.includes(it.journal as string)) throw bad("journal must be one of " + JOURNALS.join(", "));
    if (it.part != null && !PARTS.includes(it.part as never)) throw bad("part must be whole, cover or interior");
    if (it.palette != null && (typeof it.palette !== "string" || it.palette.length > 120)) throw bad("palette must be a name up to 120 characters");
    const arrangement = it.arrangement ?? 1;
    if (!Number.isInteger(arrangement) || (arrangement as number) < 1 || (arrangement as number) > 100) throw bad("arrangement must be a whole number 1–100");
    return { project: it.project, journal: (it.journal as string) ?? null, part: (it.part as Spec["part"]) ?? "whole", palette: (it.palette as string) ?? null, arrangement: arrangement as number };
  });
}

async function quota(store: Store, n: number) {
  if ((await store.rendersSince(864e5)) + n > LIMITS.rendersPerDay) throw new Http(429, `Preview limit of ${LIMITS.rendersPerDay} renders per day`);
  if ((await store.rendersSince(30 * 864e5)) + n > LIMITS.rendersPerMonth) throw new Http(429, `Preview limit of ${LIMITS.rendersPerMonth} renders per 30 days`);
}

/** Suggested Google Drive location: Dove Expressions/Exports/<project>/<YYYY-MM-DD>/<filename>. */
export function driveFolder(s: Spec, createdAt: string) {
  const safe = (v: string) => v.replace(/[^A-Za-z0-9 ._-]+/g, "-").slice(0, 80);
  return ["Dove Expressions", "Exports", safe(s.project), createdAt.slice(0, 10)];
}

async function granted(store: Store, key: Key) {
  return (await store.snapshots(key.projects)).map(s => ({ id: s.id, name: s.name, studio: s.studio }));
}

// ---------- agent endpoints ----------
async function submit(d: Deps, key: Key, body: unknown) {
  const specs = parseBatch(body);
  await quota(d.store, specs.length);
  const allowed = await granted(d.store, key);
  const paper = new Map<string, string>();
  const batch = hex(8);
  const jobs: Job[] = [];
  for (const [i, s] of specs.entries()) {
    const byId = allowed.filter(p => p.id === s.project);
    const match = byId.length ? byId : allowed.filter(p => p.name === s.project);
    if (match.length !== 1) throw new Http(404, `Item ${i + 1}: unknown or ambiguous project`);
    const p = match[0];
    s.project = p.id;
    if (s.arrangement !== 1 && !s.palette) throw new Http(422, `Item ${i + 1}: specify a palette`);
    if (p.studio === "product") {
      if (s.journal || s.part !== "whole") throw new Http(422, `Item ${i + 1}: Product exports use the saved print plan (no journal or part)`);
      if (s.palette) {
        const pal = (catalog as { id: string; name: string; count: number; white: number }[]).find(v => v.id === s.palette || v.name === s.palette);
        if (!paper.has(p.id)) {
          const snap = await readSnapshot(d.store, p.id);
          paper.set(p.id, (snap.colors as { paper?: string } | undefined)?.paper === "white" ? "white" : "count");
        }
        const mode = paper.get(p.id) as "white" | "count";
        if (!pal || s.arrangement > pal[mode]) throw new Http(422, `Item ${i + 1}: invalid Product palette or arrangement`);
        s.palette = pal.id;
      }
    } else if (!s.journal) throw new Http(422, `Item ${i + 1}: select a Color Studio journal`);
    jobs.push({ id: hex(16), kind: "job", agent: key.hash, batch, position: i, spec: s, status: "queued", attempt: 1, result: null, token: null, expires_at: null, created_at: iso() });
  }
  await d.store.addJobs(jobs);
  await d.store.log("queued " + jobs.length, key.hash, batch);
  kick(d);
  return json({ jobs: jobs.map(j => j.id), batch }, 202);
}

async function owned(store: Store, id: string, key: Key) {
  if (!JOB_ID.test(id)) throw new Http(404, "Not found");
  const j = await store.job(id);
  if (!j || j.agent !== key.hash) throw new Http(404, "Not found");
  return j;
}

async function status(d: Deps, key: Key, id: string) {
  const j = await owned(d.store, id, key);
  if (j.status === "queued") kick(d);
  const out: Record<string, unknown> = { status: j.status, attempt: j.attempt, spec: j.spec, ...(j.result ?? {}) };
  if (j.status === "ready") {
    if (!j.expires_at || Date.parse(j.expires_at) <= Date.now()) return json({ status: "expired" });
    Object.assign(out, { download: `${d.base}/files/${j.id}/${j.token}`, expires: Math.floor(Date.parse(j.expires_at) / 1000), filename: filename(j.spec, j.id), folder: driveFolder(j.spec, j.created_at) });
  }
  if (j.status === "queued") out.position = await d.store.queued();
  return json(out);
}

async function retry(d: Deps, key: Key, id: string) {
  const j = await owned(d.store, id, key);
  if (j.status !== "failed" || j.attempt >= 2 || Date.parse(j.created_at) <= Date.now() - LIMITS.retryWithinSeconds * 1000)
    throw new Http(409, "Only a failed job can be retried, once, within 24 hours");
  await quota(d.store, 1);
  await d.store.update(id, { status: "queued", result: null, attempt: j.attempt + 1 });
  await d.store.log("retry", key.hash, id);
  kick(d);
  return json({ job: id }, 202);
}

async function download(d: Deps, id: string, token: string) {
  if (!JOB_ID.test(id) || !/^[A-Za-z0-9_-]{40,64}$/.test(token)) throw new Http(404, "Not found");
  const j = await d.store.job(id);
  const key = j ? await d.store.key(j.agent) : null;
  if (!j || !key || key.revoked || j.status !== "ready" || !j.token || !j.expires_at || Date.parse(j.expires_at) <= Date.now() || !safeEqual(j.token, token))
    throw new Http(404, "Not found");
  await d.store.log("download", j.agent, id);
  // A short-lived signed link straight to the private file (files are larger than a function response may be).
  const url = await d.store.signedDownload(`exports/${id}.pdf`, 120, filename(j.spec, id));
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "private, no-store", "referrer-policy": "no-referrer" } });
}

// ---------- owner endpoints ----------
async function usesArtwork(store: Store, id: string) {
  const data = await readSnapshot(store, id);
  return ((data.artwork as { assets?: unknown[] } | undefined)?.assets ?? []).length > 0;
}

async function readSnapshot(store: Store, id: string) {
  const bytes = await store.get(`snapshots/${id}.json`);
  if (!bytes) throw new Http(404, "Snapshot file missing");
  return JSON.parse(Buffer.from(bytes).toString("utf8")) as Record<string, unknown>;
}

function describe(data: Record<string, unknown>, bytes: number, source: Snapshot["source"], id: string): Snapshot {
  if (typeof data.name !== "string" || !data.name.trim()) throw new Http(422, "The file has no project name");
  const files = (data._agentFiles ?? []) as { data?: unknown }[];
  if (!Array.isArray(files) || files.some(f => typeof f?.data !== "string" || !f.data.startsWith("data:image/"))) throw new Http(422, "Artwork in the file must be images");
  const studio: Studio = "productType" in data ? "product" : "color";
  if (studio === "product" && (typeof data.id !== "string" || !data.dimensions)) throw new Http(422, "Not a Product Studio project file");
  if (studio === "color" && typeof data.journal !== "string") throw new Http(422, "Not a Color Studio project file");
  return { id, name: data.name.slice(0, 160), studio, source, bytes, created_at: iso(), artwork: files.length };
}

async function owner(d: Deps, me: string, method: string, parts: string[], body: () => Promise<unknown>) {
  const s = d.store;
  const [, what, id, action] = parts;
  if (what === "snapshots") {
    if (method === "GET" && !id) return json(await s.snapshots());
    if (method === "POST" && !id) {
      const b = (await body()) as { id?: string };
      if (!b?.id || !ID.test(b.id)) throw new Http(422, "id: 1–80 letters, digits, - or _");
      if ((await s.snapshots([b.id])).length) throw new Http(409, "That id is taken; snapshots never change — use a new id");
      const up = await s.signedUpload(`snapshots/${b.id}.json`);
      return json({ id: b.id, upload: up.url, method: "PUT", contentType: "application/json", then: `POST ${d.base}/owner/snapshots/${b.id}/commit` });
    }
    if (!id || !ID.test(id)) throw new Http(404, "Not found");
    if (method === "POST" && action === "commit") {
      // source "online": the owner page read one of Sydni's online Product Studio projects with her own session.
      const b = (await body()) as { source?: string };
      const source: Snapshot["source"] = b?.source === "online" ? "online" : "file";
      if ((await s.snapshots([id])).length) throw new Http(409, "Already added");
      const size = await s.size(`snapshots/${id}.json`);
      if (size == null) throw new Http(404, "Upload the file first");
      if (size > LIMITS.snapshotBytes) { await s.remove([`snapshots/${id}.json`]); throw new Http(413, "Snapshot larger than 100 MiB"); }
      let snap: Snapshot;
      try { snap = describe(await readSnapshot(s, id), size, source, id); } catch (e) { await s.remove([`snapshots/${id}.json`]); throw e instanceof Http ? e : new Http(422, "Not a project file"); }
      await s.addSnapshot(snap);
      await s.log("snapshot " + id, me);
      const warning = source === "online" && snap.studio === "product" && snap.artwork === 0 && await usesArtwork(s, id)
        ? "This online copy has no uploaded artwork (it lives only on the device). Use Save private project file for projects with uploaded art." : undefined;
      return json({ ...snap, warning }, 201);
    }
    if (method === "DELETE" && !action) {
      await s.removeSnapshot(id);
      await s.remove([`snapshots/${id}.json`]);
      await s.log("snapshot removed " + id, me);
      return json({ removed: id });
    }
  }
  if (what === "keys") {
    if (method === "GET" && !id) return json((await s.keys()).filter(k => k.role === "agent").map(({ hash: _h, ...k }) => k));
    if (method === "POST" && !id) {
      const b = (await body()) as { label?: string; projects?: string[] };
      if (!b?.label || !ID.test(b.label)) throw new Http(422, "label: 1–80 letters, digits, - or _ (one per integration)");
      if (!Array.isArray(b.projects) || !b.projects.length || b.projects.some(p => typeof p !== "string" || !ID.test(p))) throw new Http(422, "projects: snapshot ids");
      const found = await s.snapshots(b.projects);
      if (found.length !== new Set(b.projects).size) throw new Http(404, "Unknown snapshot id");
      const secret = "dak_" + urlsafe(32);
      const hash = await sha256(secret);
      await s.addKey({ hash, label: b.label, role: "agent", projects: [...new Set(b.projects)] });
      await s.log("grant " + b.label, me);
      return json({ label: b.label, projects: b.projects, key: secret, note: "Shown once. Store it in the agent's secret settings, never in a prompt or a file." }, 201);
    }
    if (method === "POST" && id === "revoke") {
      const b = (await body()) as { label?: string };
      if (!b?.label || !ID.test(b.label)) throw new Http(422, "label");
      const keys = (await s.keys()).filter(k => k.label === b.label && k.role === "agent");
      const n = await s.revoke(b.label);
      await s.cancelQueued(keys.map(k => k.hash));
      await s.log("revoke " + b.label, me);
      return json({ revoked: n });
    }
  }
  if (what === "activity" && method === "GET") return json(await s.events(200));
  throw new Http(404, "Not found");
}

// ---------- worker ----------
let running: Promise<void> | null = null;
let lastCleanup = 0;
/** Delete expired files on ordinary requests too, so they never outlive their link for long even when no export runs. */
function maybeCleanup(d: Deps) {
  if (running || Date.now() - lastCleanup < LIMITS.cleanupEveryMs) return;
  lastCleanup = Date.now();
  d.background(cleanup(d.store).catch(e => console.error("agent cleanup", (e as Error)?.message)));
}
export const resetCleanupTimer = () => { lastCleanup = 0; };
/** Start the worker after this response if nothing is running in this instance (the database lock keeps it to one render overall). */
export function kick(d: Deps) {
  if (running) return;
  running = work(d).catch(e => console.error("agent worker", e instanceof Error ? e.message : e)).finally(() => { running = null; });
  d.background(running);
}

export async function work(d: Deps) {
  const s = d.store;
  const started = Date.now();
  lastCleanup = Date.now();
  await cleanup(s);
  while (Date.now() - started < LIMITS.claimWindowMs) {
    const job = await s.claim(LIMITS.staleSeconds);
    if (!job) return;
    await process(d, job);
  }
}

export async function cleanup(s: Store) {
  const old = await s.expiredReady();
  if (old.length) {
    await s.remove(old.map(j => `exports/${j.id}.pdf`));
    for (const j of old) await s.update(j.id, { status: "expired", token: null });
  }
  await s.prune(LIMITS.historyDays);
}

async function process(d: Deps, job: Job) {
  const s = d.store;
  let phase = "loading";
  const stage = async (st: string) => { phase = st; await s.update(job.id, { status: st }); await s.log(st, job.agent, job.id); };
  await s.log("loading", job.agent, job.id);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), LIMITS.renderSeconds * 1000);
  try {
    if ((await s.readyBytes()) > LIMITS.activeBytes) throw new RenderError("Storage full; wait for links to expire");
    const data = await readSnapshot(s, job.spec.project);
    if ("productType" in data && job.spec.palette) {
      const colors = (data.colors ?? {}) as Record<string, unknown>;
      data.colors = { ...colors, paletteId: job.spec.palette, arrangement: job.spec.arrangement - 1, overrides: {} };
    }
    const out = await render(data, job.spec, { ...d.renderOptions(), stage, signal: ac.signal });
    if (ac.signal.aborted) throw new RenderError("Timeout");
    if (out.pdf.byteLength > LIMITS.fileBytes) throw new RenderError("File too large");
    await stage("validating");
    const checked = await validatePdf(out.pdf, out.pages, out.product);
    const digest = createHash("sha256").update(out.pdf).digest("hex");
    const key = await s.key(job.agent);
    if (!key || key.revoked) { await stage("cancelled"); return; }
    await s.put(`exports/${job.id}.pdf`, out.pdf, "application/pdf");
    await s.update(job.id, {
      status: "ready",
      result: { pages: checked.pages, widthPt: checked.widthPt, heightPt: checked.heightPt, fonts: checked.fonts, images: checked.images, bytes: out.pdf.byteLength, sha256: digest },
      token: urlsafe(32),
      expires_at: iso(Date.now() + LIMITS.linkSeconds * 1000),
    });
    await s.log("ready", job.agent, job.id);
  } catch (e) {
    const error = ac.signal.aborted ? "Timeout" : e instanceof RenderError || e instanceof InvalidPdf || e instanceof Http ? e.message : (e as Error)?.name || "Error";
    if (!(e instanceof RenderError || e instanceof InvalidPdf)) console.error("agent render", job.id, (e as Error)?.message);
    await s.update(job.id, { status: "failed", result: { error, phase } });
    await s.log("failed", job.agent, job.id);
  } finally {
    clearTimeout(timer);
  }
}

// ---------- entry ----------
export async function handle(req: Request, path: string, d: Deps): Promise<Response> {
  const parts = path.split("/").filter(Boolean);
  const method = req.method.toUpperCase();
  let parsed: unknown;
  const body = async () => {
    if (parsed !== undefined) return parsed;
    const text = await req.text();
    if (text.length > 1_000_000) throw new Http(413, "Request too large");
    try { parsed = text ? JSON.parse(text) : {}; } catch { throw new Http(400, "Body must be JSON"); }
    return parsed;
  };
  try {
    if (method === "GET" && parts[0] === "files" && parts.length === 3) return await download(d, parts[1], parts[2]);
    if (parts[0] === "owner") {
      const me = await who(req, d.store, true);
      maybeCleanup(d);
      return await owner(d, (me as { id: string }).id, method, parts, body);
    }
    const me = await who(req, d.store, false);
    const key = (me as { key: Key }).key;
    maybeCleanup(d);
    if (method === "GET" && path === "/projects") return json(await granted(d.store, key));
    if (method === "POST" && path === "/exports") return await submit(d, key, await body());
    if (parts[0] === "exports" && parts.length === 2 && method === "GET") return await status(d, key, parts[1]);
    if (parts[0] === "exports" && parts.length === 3 && parts[2] === "retry" && method === "POST") return await retry(d, key, parts[1]);
    throw new Http(404, "Not found");
  } catch (e) {
    if (e instanceof Http) return json({ detail: e.message }, e.status, e.status === 401 ? { "www-authenticate": "Bearer" } : {});
    console.error("agent api", (e as Error)?.message);
    return json({ detail: "Server error" }, 500);
  }
}
