/**
 * Where the export service keeps its state: an ISOLATED Supabase project used only for exports
 * (never the Hearing God / Product Studio project), holding two tables and one private bucket:
 *   agent_export_keys_preview  — hashed keys (agent keys, owner keys, owner account ids)
 *   agent_export_jobs_preview  — kind 'job' (exports), 'snapshot' (granted projects), 'event' (activity log)
 *   agent-exports-preview      — snapshots/<id>.json and exports/<job>.pdf, never public
 * The server's key for that project can reach nothing else. Owner sign-in is checked against the main
 * project's PUBLIC auth endpoint (publishable key + Sydni's own session token) — no privileged key.
 * The memory store is the same contract for tests.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Role = "agent" | "owner";
export type Key = { hash: string; label: string; role: Role; projects: string[]; revoked: boolean; created_at: string; last_used_at?: string | null };
export type Studio = "product" | "color";
export type Spec = { project: string; journal: string | null; part: "whole" | "cover" | "interior"; palette: string | null; arrangement: number };
export type Job = {
  id: string; kind: "job"; agent: string; batch: string; position: number; spec: Spec;
  status: string; attempt: number; result: Record<string, unknown> | null; token: string | null;
  expires_at: string | null; created_at: string; started_at?: string | null; updated_at?: string;
};
export type Snapshot = { id: string; name: string; studio: Studio; source: "file" | "online"; bytes: number; created_at: string; artwork: number };
export type Event = { at: string; event: string; agent: string; job: string };

export interface Store {
  key(hash: string): Promise<Key | null>;
  keys(): Promise<Key[]>;
  addKey(k: Omit<Key, "created_at" | "revoked">): Promise<void>;
  revoke(label: string): Promise<number>;
  touch(hash: string): Promise<void>;
  /** Count one request for this key in the current minute (shared by all server instances); returns the count. */
  hit(hash: string): Promise<number>;

  snapshots(ids?: string[]): Promise<Snapshot[]>;
  addSnapshot(s: Snapshot): Promise<void>;
  removeSnapshot(id: string): Promise<void>;

  addJobs(jobs: Job[]): Promise<void>;
  job(id: string): Promise<Job | null>;
  update(id: string, patch: Partial<Job>): Promise<void>;
  /** Atomically fail stalled renders and claim the oldest queued job of a live key; null when busy or empty. */
  claim(staleSeconds: number): Promise<Job | null>;
  /** Render attempts in the last `ms` milliseconds, all keys (the daily and monthly cost caps). */
  rendersSince(ms: number): Promise<number>;
  readyBytes(): Promise<number>;
  expiredReady(): Promise<Job[]>;
  cancelQueued(agentHashes: string[]): Promise<void>;
  /** Forget finished jobs and activity older than `days`. */
  prune(days: number): Promise<void>;
  queued(): Promise<number>;

  log(event: string, agent: string, job?: string): Promise<void>;
  events(limit: number): Promise<Event[]>;

  /** Private bucket. */
  put(path: string, body: Uint8Array, type: string): Promise<void>;
  get(path: string): Promise<Uint8Array | null>;
  remove(paths: string[]): Promise<void>;
  signedDownload(path: string, seconds: number, filename: string): Promise<string>;
  signedUpload(path: string): Promise<{ url: string; token: string }>;
  size(path: string): Promise<number | null>;

  /** The main-project Supabase account behind a session token (owner sign-in), or null. */
  account(token: string): Promise<string | null>;
}

export const KEYS = "agent_export_keys";
export const JOBS = "agent_export_jobs";
export const BUCKET = "agent-exports";
const iso = (t = Date.now()) => new Date(t).toISOString();
const DONE = ["ready", "expired", "failed", "cancelled"];

/** The main project's public sign-in check: who does this session token belong to? (publishable key only) */
export function ownerAuth(mainUrl: string, publishableKey: string) {
  return async (token: string): Promise<string | null> => {
    const r = await fetch(new URL("/auth/v1/user", mainUrl), { headers: { apikey: publishableKey, authorization: "Bearer " + token }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (!r?.ok) return null;
    const u = (await r.json().catch(() => null)) as { id?: string } | null;
    return typeof u?.id === "string" ? u.id : null;
  };
}

export function supabaseStore(url: string, secret: string, account: (token: string) => Promise<string | null>): Store {
  const sb: SupabaseClient = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const ok = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };
  const bucket = () => sb.storage.from(BUCKET);
  const toSnapshot = (r: { id: string; spec: Record<string, unknown>; created_at: string }): Snapshot =>
    ({ ...(r.spec as Omit<Snapshot, "id" | "created_at">), id: r.id.slice("snapshot:".length), created_at: r.created_at });
  return {
    async key(hash) { return ok(await sb.from(KEYS).select("*").eq("hash", hash).maybeSingle()) as Key | null; },
    async keys() { return ok(await sb.from(KEYS).select("*").order("created_at")) as Key[]; },
    async addKey(k) { ok(await sb.from(KEYS).insert(k)); },
    async revoke(label) { return (ok(await sb.from(KEYS).update({ revoked: true }).eq("label", label).eq("revoked", false).select("hash")) as unknown[]).length; },
    async touch(hash) { ok(await sb.from(KEYS).update({ last_used_at: iso() }).eq("hash", hash)); },
    async hit(hash) { return Number(ok(await sb.rpc("agent_export_hit", { key_hash: hash }))); },

    async snapshots(ids) {
      let q = sb.from(JOBS).select("id,spec,created_at").eq("kind", "snapshot");
      if (ids) q = q.in("id", ids.map(i => "snapshot:" + i));
      return (ok(await q.order("created_at")) as never[]).map(toSnapshot);
    },
    async addSnapshot(s) {
      const { id, created_at: _c, ...spec } = s;
      ok(await sb.from(JOBS).insert({ id: "snapshot:" + id, kind: "snapshot", spec, status: "ready" }));
    },
    async removeSnapshot(id) { ok(await sb.from(JOBS).delete().eq("id", "snapshot:" + id)); },

    async addJobs(jobs) { ok(await sb.from(JOBS).insert(jobs.map(({ created_at: _c, ...j }) => j))); },
    async job(id) { return ok(await sb.from(JOBS).select("*").eq("id", id).eq("kind", "job").maybeSingle()) as Job | null; },
    async update(id, patch) { ok(await sb.from(JOBS).update({ ...patch, updated_at: iso() }).eq("id", id)); },
    async claim(stale) { const rows = ok(await sb.rpc("agent_export_claim", { stale_seconds: stale })) as Job[]; return rows?.[0] ?? null; },
    async rendersSince(ms) {
      const rows = ok(await sb.from(JOBS).select("attempt").eq("kind", "job").gt("created_at", iso(Date.now() - ms)).neq("status", "cancelled")) as { attempt: number }[];
      return rows.reduce((n, r) => n + r.attempt, 0);
    },
    async readyBytes() {
      const rows = ok(await sb.from(JOBS).select("result").eq("kind", "job").eq("status", "ready")) as { result: { bytes?: number } | null }[];
      return rows.reduce((n, r) => n + (r.result?.bytes ?? 0), 0);
    },
    async expiredReady() { return ok(await sb.from(JOBS).select("*").eq("kind", "job").eq("status", "ready").lt("expires_at", iso())) as Job[]; },
    async cancelQueued(hashes) { if (hashes.length) ok(await sb.from(JOBS).update({ status: "cancelled", updated_at: iso() }).eq("kind", "job").eq("status", "queued").in("agent", hashes)); },
    async prune(days) {
      const before = iso(Date.now() - days * 864e5);
      ok(await sb.from(JOBS).delete().eq("kind", "job").in("status", DONE.filter(s => s !== "ready")).lt("created_at", before));
      ok(await sb.from(JOBS).delete().eq("kind", "event").lt("created_at", before));
    },
    async queued() { const r = await sb.from(JOBS).select("id", { count: "exact", head: true }).eq("kind", "job").eq("status", "queued"); if (r.error) throw r.error; return r.count ?? 0; },

    async log(event, agent, job = "") {
      ok(await sb.from(JOBS).insert({ id: "event:" + crypto.randomUUID(), kind: "event", agent: agent.startsWith("owner:") ? null : agent || null, event, spec: { job, by: agent.slice(0, 12) } }));
    },
    async events(limit) {
      const rows = ok(await sb.from(JOBS).select("created_at,event,agent,spec").eq("kind", "event").order("created_at", { ascending: false }).limit(limit)) as { created_at: string; event: string; agent: string | null; spec: { job?: string; by?: string } }[];
      return rows.map(r => ({ at: r.created_at, event: r.event, agent: (r.agent ?? r.spec?.by ?? "").slice(0, 12), job: r.spec?.job ?? "" }));
    },

    async put(path, body, type) { ok(await bucket().upload(path, body, { contentType: type, upsert: true })); },
    async get(path) { const r = await bucket().download(path); if (r.error) return null; return new Uint8Array(await r.data.arrayBuffer()); },
    async remove(paths) { if (paths.length) ok(await bucket().remove(paths)); },
    async signedDownload(path, seconds, filename) { return (ok(await bucket().createSignedUrl(path, seconds, { download: filename })) as { signedUrl: string }).signedUrl; },
    async signedUpload(path) { const d = ok(await bucket().createSignedUploadUrl(path, { upsert: true })) as { signedUrl: string; token: string }; return { url: d.signedUrl, token: d.token }; },
    async size(path) {
      const slash = path.lastIndexOf("/");
      const r = await bucket().list(path.slice(0, slash), { search: path.slice(slash + 1), limit: 5 });
      const f = r.data?.find(o => o.name === path.slice(slash + 1));
      return f ? Number((f.metadata as { size?: number } | null)?.size ?? 0) : null;
    },

    account,
  };
}

/** Same behaviour, in memory (tests and local runs). */
export function memoryStore(accounts: Record<string, string> = {}): Store & { files: Map<string, Uint8Array> } {
  const keys = new Map<string, Key>();
  const jobs = new Map<string, Job>();
  const snaps = new Map<string, Snapshot>();
  const events: Event[] = [];
  const files = new Map<string, Uint8Array>();
  let claiming = false;
  const hits = new Map<string, { minute: number; n: number }>();
  const live = ["loading", "preparing", "printing", "validating"];
  return {
    files,
    async key(h) { return keys.get(h) ?? null; },
    async keys() { return [...keys.values()]; },
    async addKey(k) { if (keys.has(k.hash)) throw new Error("duplicate key"); keys.set(k.hash, { ...k, revoked: false, created_at: iso() }); },
    async revoke(label) { let n = 0; for (const k of keys.values()) if (k.label === label && !k.revoked) { k.revoked = true; n++; } return n; },
    async touch(h) { const k = keys.get(h); if (k) k.last_used_at = iso(); },
    async hit(h) { const minute = Math.floor(Date.now() / 60000), r = hits.get(h); const n = r && r.minute === minute ? r.n + 1 : 1; hits.set(h, { minute, n }); return n; },
    async snapshots(ids) { return [...snaps.values()].filter(s => !ids || ids.includes(s.id)); },
    async addSnapshot(s) { if (snaps.has(s.id)) throw new Error("duplicate snapshot"); snaps.set(s.id, s); },
    async removeSnapshot(id) { snaps.delete(id); },
    async addJobs(js) { for (const j of js) jobs.set(j.id, { ...j, created_at: j.created_at || iso(), updated_at: iso() }); },
    async job(id) { const j = jobs.get(id); return j ? structuredClone(j) : null; },
    async update(id, patch) { const j = jobs.get(id); if (j) Object.assign(j, patch, { updated_at: iso() }); },
    async claim(stale) {
      if (claiming) return null;
      claiming = true;
      try {
        for (const j of jobs.values()) if (live.includes(j.status) && Date.parse(j.updated_at!) < Date.now() - stale * 1000) Object.assign(j, { status: "failed", result: { error: "Timeout", phase: j.status } });
        if ([...jobs.values()].some(j => live.includes(j.status))) return null;
        const next = [...jobs.values()].filter(j => j.status === "queued" && !keys.get(j.agent)?.revoked).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.position - b.position)[0];
        if (!next) return null;
        Object.assign(next, { status: "loading", started_at: iso(), updated_at: iso() });
        return structuredClone(next);
      } finally { claiming = false; }
    },
    async rendersSince(ms) { return [...jobs.values()].filter(j => j.status !== "cancelled" && Date.parse(j.created_at) > Date.now() - ms).reduce((n, j) => n + j.attempt, 0); },
    async readyBytes() { return [...jobs.values()].filter(j => j.status === "ready").reduce((n, j) => n + Number(j.result?.bytes ?? 0), 0); },
    async expiredReady() { return [...jobs.values()].filter(j => j.status === "ready" && j.expires_at && Date.parse(j.expires_at) < Date.now()).map(j => structuredClone(j)); },
    async cancelQueued(hs) { for (const j of jobs.values()) if (j.status === "queued" && hs.includes(j.agent)) j.status = "cancelled"; },
    async prune(days) { const before = Date.now() - days * 864e5; for (const [id, j] of jobs) if (DONE.includes(j.status) && j.status !== "ready" && Date.parse(j.created_at) < before) jobs.delete(id); },
    async queued() { return [...jobs.values()].filter(j => j.status === "queued").length; },
    async log(event, agent, job = "") { events.unshift({ at: iso(), event, agent: agent.slice(0, 12), job }); },
    async events(limit) { return events.slice(0, limit); },
    async put(p, b) { files.set(p, b); },
    async get(p) { return files.get(p) ?? null; },
    async remove(ps) { for (const p of ps) files.delete(p); },
    async signedDownload(p, s, f) { return `memory://${p}?expires=${s}&download=${encodeURIComponent(f)}`; },
    async signedUpload(p) { return { url: `memory://upload/${p}`, token: "t" }; },
    async size(p) { return files.get(p)?.byteLength ?? null; },
    async account(token) { return accounts[token] ?? null; },
  };
}
