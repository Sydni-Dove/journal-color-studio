/**
 * The hosted agent export API's rules, with an in-memory store and a stand-in renderer
 * (the real Chromium path is covered by tests/agent/e2e.test.ts).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";

vi.mock("../../server/agent/render", async orig => {
  const real = await orig<typeof import("../../server/agent/render")>();
  return { ...real, render: vi.fn() };
});
import { render, RenderError } from "../../server/agent/render";
import { handle, work, sha256, LIMITS, filename, resetCleanupTimer, type Deps } from "../../server/agent/core";
import { memoryStore } from "../../server/agent/store";

const BASE = "https://preview.example/api/agent";
const OWNER_KEY = "owner-test-key-0123456789abcdef";
let store: ReturnType<typeof memoryStore>;
let deps: Deps;
const pending: Promise<unknown>[] = [];

/** A PDF with `pages` pages; with `standardFont`, text in Helvetica that is NOT embedded (a printer would substitute it). */
async function pdf(pages: number, standardFont = false) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) { const p = doc.addPage([612, 792]); if (standardFont) p.drawText("Page " + (i + 1), { x: 50, y: 700, font }); }
  return doc.save();
}

const call = async (method: string, path: string, key?: string, body?: unknown) => {
  const r = await handle(new Request(BASE + path, { method, headers: { ...(key ? { authorization: "Bearer " + key } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }), path, deps);
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null, headers: r.headers };
};
const settle = async () => { while (pending.length) await pending.shift(); };

const productSnap = { id: "p1", name: "Fictional Planner", productType: "planner", dimensions: { sizePresetId: "8.5x11" }, colors: { paletteId: "dove-signature", arrangement: 0 } };
const colorSnap = { name: "prayer-journal", journal: "prayer", _agentFiles: [{ id: "a", name: "Sample", data: "data:image/png;base64,iVBORw0KGgo=" }] };

async function addSnapshot(id: string, data: unknown) {
  const r = await call("POST", "/owner/snapshots", OWNER_KEY, { id });
  expect(r.status).toBe(200);
  await store.put(`snapshots/${id}.json`, new TextEncoder().encode(JSON.stringify(data)), "application/json");
  return call("POST", `/owner/snapshots/${id}/commit`, OWNER_KEY);
}

beforeEach(async () => {
  store = memoryStore({ "a.b.c-session-token-xxxxxxxx": "uid-sydni", "x.y.z-a-stranger-session-token": "uid-stranger" });
  resetCleanupTimer();
  deps = { store, base: BASE, background: p => void pending.push(p), renderOptions: () => ({ productRoot: "/nowhere", colorOrigin: "https://color.invalid", launch: async () => { throw new Error("no browser in unit tests"); } }) };
  await store.addKey({ hash: await sha256(OWNER_KEY), label: "owner-test", role: "owner", projects: [] });
  await store.addKey({ hash: "owner:uid-sydni", label: "sydni", role: "owner", projects: [] });
  vi.mocked(render).mockReset();
  vi.mocked(render).mockImplementation(async (_s, spec, o) => { await o.stage("preparing"); await o.stage("printing"); return { pdf: await pdf(spec.part === "cover" ? 2 : 3), pages: spec.part === "cover" ? 2 : 3, product: true }; });
});

describe("agent export API", () => {
  it("full flow: owner adds projects and a key; agent lists, submits a batch, polls, downloads", async () => {
    expect((await addSnapshot("planner", productSnap)).status).toBe(201);
    expect((await addSnapshot("colors", colorSnap)).body).toMatchObject({ studio: "color", artwork: 1 });
    const grant = await call("POST", "/owner/keys", OWNER_KEY, { label: "chatgpt", projects: ["planner", "colors"] });
    expect(grant.status).toBe(201);
    const key = grant.body.key as string;
    expect(key).toMatch(/^dak_/);
    expect((await store.keys()).some(k => k.hash === key)).toBe(false); // only the hash is stored

    expect((await call("GET", "/projects", key)).body).toEqual([{ id: "planner", name: "Fictional Planner", studio: "product" }, { id: "colors", name: "prayer-journal", studio: "color" }]);
    const sub = await call("POST", "/exports", key, { items: [{ project: "Fictional Planner", palette: "dove-coral", arrangement: 2 }, { project: "colors", journal: "prayer", palette: "Berry Pink", part: "cover" }] });
    expect(sub.status).toBe(202);
    expect(sub.body.jobs).toHaveLength(2);
    const first = (await call("GET", "/exports/" + sub.body.jobs[0], key)).body;
    expect(first.status, JSON.stringify(first)).toMatch(/queued|loading|preparing|printing|validating|ready/);
    await settle();
    expect(render).toHaveBeenCalledTimes(2);
    const [snap, spec] = vi.mocked(render).mock.calls[0];
    expect((snap as { colors: unknown }).colors).toMatchObject({ paletteId: "dove-coral", arrangement: 1, overrides: {} });
    expect(spec).toMatchObject({ project: "planner", part: "whole" });
    const done = await call("GET", "/exports/" + sub.body.jobs[1], key);
    expect(done.body).toMatchObject({ status: "ready", pages: 2, widthPt: 612, heightPt: 792, fonts: 0 });
    expect(done.body.filename).toBe(filename(done.body.spec, sub.body.jobs[1]));
    expect(done.body.download).toMatch(new RegExp(`^${BASE}/files/${sub.body.jobs[1]}/[A-Za-z0-9_-]{43}$`));
    expect(store.files.get(`exports/${sub.body.jobs[1]}.pdf`)?.byteLength).toBe(done.body.bytes);

    const path = done.body.download.slice(BASE.length);
    const dl = await call("GET", path);
    expect(dl.status).toBe(302);
    expect(dl.headers.get("location")).toContain(`exports/${sub.body.jobs[1]}.pdf`);
    expect((await call("GET", path.slice(0, -2) + "xx")).status).toBe(404);
    const log = (await call("GET", "/owner/activity", OWNER_KEY)).body.map((e: { event: string }) => e.event);
    expect(log).toEqual(expect.arrayContaining(["grant chatgpt", "queued 2", "preparing", "printing", "validating", "ready", "download"]));
  });

  it("refuses missing, wrong and cross-role keys, and keeps agents to their own projects and jobs", async () => {
    await addSnapshot("planner", productSnap);
    await addSnapshot("colors", colorSnap);
    const a = (await call("POST", "/owner/keys", OWNER_KEY, { label: "a", projects: ["planner", "colors"] })).body.key;
    const b = (await call("POST", "/owner/keys", OWNER_KEY, { label: "b", projects: ["colors"] })).body.key;
    expect((await call("GET", "/projects")).status).toBe(401);
    expect((await call("GET", "/projects", "dak_wrongwrongwrongwrongwrong")).status).toBe(401);
    expect((await call("GET", "/projects", OWNER_KEY)).status).toBe(403);
    expect((await call("GET", "/owner/keys", a)).status).toBe(403);
    expect((await call("POST", "/exports", b, { items: [{ project: "planner" }] })).status).toBe(404);
    const job = (await call("POST", "/exports", a, { items: [{ project: "colors", journal: "dream" }] })).body.jobs[0];
    expect((await call("GET", "/exports/" + job, b)).status).toBe(404);
    expect((await call("GET", "/owner/keys", OWNER_KEY)).body.every((k: object) => !("hash" in k))).toBe(true);
  });

  it("validates requests like the Python service", async () => {
    await addSnapshot("planner", productSnap);
    await addSnapshot("colors", colorSnap);
    const k = (await call("POST", "/owner/keys", OWNER_KEY, { label: "v", projects: ["planner", "colors"] })).body.key;
    const bad = async (body: unknown) => (await call("POST", "/exports", k, body)).status;
    expect(await bad({ items: [] })).toBe(422);
    expect(await bad({ items: Array(67).fill({ project: "planner" }) })).toBe(422);
    expect(await bad({ items: [{ project: "planner", extra: 1 }] })).toBe(422);
    expect(await bad({ items: [{ project: "planner", journal: "prayer" }] })).toBe(422);
    expect(await bad({ items: [{ project: "planner", palette: "no-such" }] })).toBe(422);
    expect(await bad({ items: [{ project: "planner", palette: "dove-charcoal", arrangement: 2 }] })).toBe(422);
    expect(await bad({ items: [{ project: "planner", arrangement: 2 }] })).toBe(422);
    expect(await bad({ items: [{ project: "colors" }] })).toBe(422);
    expect(await bad({ items: [{ project: "colors", journal: "nope" }] })).toBe(422);
    expect(await bad({ items: [{ project: "colors", journal: "jg", part: "spine" }] })).toBe(422);
    expect(await bad({ items: [{ project: "colors", journal: "jg", arrangement: 0, palette: "x" }] })).toBe(422);
    expect(await bad({ items: [{ project: "colors", journal: "mwg:planner2027", part: "interior" }] })).toBe(202);
  });

  it("failed renders say where they stopped, can be retried once, and the daily cap holds", async () => {
    await addSnapshot("colors", colorSnap);
    const k = (await call("POST", "/owner/keys", OWNER_KEY, { label: "r", projects: ["colors"] })).body.key;
    vi.mocked(render).mockImplementationOnce(async (_s, _spec, o) => { await o.stage("preparing"); throw new RenderError("Unknown palette or arrangement for this journal"); });
    const job = (await call("POST", "/exports", k, { items: [{ project: "colors", journal: "prayer", palette: "Nope" }] })).body.jobs[0];
    await settle();
    expect((await call("GET", "/exports/" + job, k)).body).toMatchObject({ status: "failed", phase: "preparing", error: "Unknown palette or arrangement for this journal", attempt: 1 });
    expect((await call("POST", `/exports/${job}/retry`, k)).status).toBe(202);
    await settle();
    expect((await call("GET", "/exports/" + job, k)).body).toMatchObject({ status: "ready", attempt: 2 });
    expect((await call("POST", `/exports/${job}/retry`, k)).status).toBe(409);
    // Page count must match what the studio reported.
    vi.mocked(render).mockImplementationOnce(async () => ({ pdf: await pdf(4), pages: 5, product: true }));
    const j2 = (await call("POST", "/exports", k, { items: [{ project: "colors", journal: "prayer" }] })).body.jobs[0];
    await settle();
    expect((await call("GET", "/exports/" + j2, k)).body).toMatchObject({ status: "failed", phase: "validating", error: "Page count mismatch (4 of 5)" });
    // 3 attempts used; the cap is global per day.
    deps.background = () => {}; // leave them queued
    const many = { items: Array(LIMITS.rendersPerDay - 3).fill({ project: "colors", journal: "jg" }) };
    expect((await call("POST", "/exports", k, many)).status).toBe(202);
    const over = await call("POST", "/exports", k, { items: [{ project: "colors", journal: "jg" }] });
    expect(over.status).toBe(429);
    expect(over.body.detail).toMatch(/per day/);
  });

  it("Color Studio pages without their artwork image, and Product fonts that are not embedded, are rejected", async () => {
    await addSnapshot("colors", colorSnap);
    const k = (await call("POST", "/owner/keys", OWNER_KEY, { label: "q", projects: ["colors"] })).body.key;
    vi.mocked(render).mockImplementationOnce(async () => ({ pdf: await pdf(2), pages: 2, product: false }));
    const j = (await call("POST", "/exports", k, { items: [{ project: "colors", journal: "prayer" }] })).body.jobs[0];
    await settle();
    expect((await call("GET", "/exports/" + j, k)).body).toMatchObject({ status: "failed", error: "Missing page image on page 1" });
    vi.mocked(render).mockImplementationOnce(async () => ({ pdf: await pdf(2, true), pages: 2, product: true }));
    const j2 = (await call("POST", "/exports", k, { items: [{ project: "colors", journal: "prayer" }] })).body.jobs[0];
    await settle();
    expect((await call("GET", "/exports/" + j2, k)).body).toMatchObject({ status: "failed", phase: "validating", error: "Unembedded font on page 1" });
  });

  it("revoking a key cancels its queue and kills its links; expired links are cleaned up", async () => {
    await addSnapshot("colors", colorSnap);
    const k = (await call("POST", "/owner/keys", OWNER_KEY, { label: "gone", projects: ["colors"] })).body.key;
    const [j1] = (await call("POST", "/exports", k, { items: [{ project: "colors", journal: "dream" }] })).body.jobs;
    await settle();
    const link = (await call("GET", "/exports/" + j1, k)).body.download.slice(BASE.length);
    let release!: () => void;
    const gate = new Promise<void>(r => (release = r));
    vi.mocked(render).mockImplementationOnce(async () => { await gate; return { pdf: await pdf(1), pages: 1, product: true }; });
    const [j2, j3] = (await call("POST", "/exports", k, { items: [{ project: "colors", journal: "dream" }, { project: "colors", journal: "jg" }] })).body.jobs;
    expect((await call("POST", "/owner/keys/revoke", OWNER_KEY, { label: "gone" })).body).toEqual({ revoked: 1 });
    release();
    await settle();
    expect((await call("GET", link)).status).toBe(404);
    expect((await call("GET", "/projects", k)).status).toBe(401);
    expect((await store.job(j2))!.status).toBe("cancelled"); // revoked while rendering: never stored
    expect((await store.job(j3))!.status).toBe("cancelled"); // still queued
    expect(store.files.has(`exports/${j2}.pdf`)).toBe(false);

    await addSnapshot("c2", colorSnap);
    const k2 = (await call("POST", "/owner/keys", OWNER_KEY, { label: "fresh", projects: ["c2"] })).body.key;
    const [j4] = (await call("POST", "/exports", k2, { items: [{ project: "c2", journal: "dream" }] })).body.jobs;
    await settle();
    await store.update(j4, { expires_at: new Date(Date.now() - 1000).toISOString() });
    expect((await call("GET", "/exports/" + j4, k2)).body).toEqual({ status: "expired" });
    await work(deps);
    expect(store.files.has(`exports/${j4}.pdf`)).toBe(false);
    expect((await store.job(j4))!).toMatchObject({ status: "expired", token: null });
  });

  it("owner endpoints: snapshot rules, signed-in owner only, online projects come from the owner's browser", async () => {
    expect((await call("POST", "/owner/snapshots", OWNER_KEY, { id: "../x" })).status).toBe(422);
    expect((await call("POST", "/owner/snapshots/nothing/commit", OWNER_KEY)).status).toBe(404);
    await store.put("snapshots/junk.json", new TextEncoder().encode("{\"name\":\"\"}"), "application/json");
    expect((await call("POST", "/owner/snapshots/junk/commit", OWNER_KEY)).status).toBe(422);
    expect(store.files.has("snapshots/junk.json")).toBe(false);
    await addSnapshot("planner", productSnap);
    expect((await call("POST", "/owner/snapshots", OWNER_KEY, { id: "planner" })).status).toBe(409);

    const session = "a.b.c-session-token-xxxxxxxx";
    expect((await call("GET", "/owner/snapshots", session)).status).toBe(200);
    // Another signed-in account of the main project is not an owner.
    expect((await call("GET", "/owner/snapshots", "x.y.z-a-stranger-session-token")).status).toBe(401);
    expect((await call("GET", "/owner/snapshots", "x.y.z-not-a-real-session-token")).status).toBe(401);
    // Online Product Studio project: read in Sydni's browser with her session, uploaded, committed as "online".
    const online = { ...productSnap, name: "Online Planner", artwork: { assets: [{ id: "x", name: "art" }] } };
    await call("POST", "/owner/snapshots", session, { id: "o1" });
    await store.put("snapshots/o1.json", new TextEncoder().encode(JSON.stringify(online)), "application/json");
    const on = await call("POST", "/owner/snapshots/o1/commit", session, { source: "online" });
    expect(on.status).toBe(201);
    expect(on.body).toMatchObject({ name: "Online Planner", source: "online", studio: "product" });
    expect(on.body.warning).toMatch(/device/);
    expect((await call("POST", "/owner/snapshots/o2/online", session, { project: "x" })).status).toBe(404); // the old server-side read is gone
    expect((await call("DELETE", "/owner/snapshots/o1", session)).status).toBe(200);
    expect(store.files.has("snapshots/o1.json")).toBe(false);
  });

  it("only one render runs at a time", async () => {
    await addSnapshot("colors", colorSnap);
    const k = (await call("POST", "/owner/keys", OWNER_KEY, { label: "c", projects: ["colors"] })).body.key;
    let active = 0, most = 0;
    vi.mocked(render).mockImplementation(async () => { active++; most = Math.max(most, active); await new Promise(r => setTimeout(r, 20)); active--; return { pdf: await pdf(1), pages: 1, product: true }; });
    await call("POST", "/exports", k, { items: Array(4).fill({ project: "colors", journal: "dream" }) });
    await Promise.all([work(deps), work(deps), work(deps)]);
    await settle();
    expect(most).toBe(1);
    expect(render).toHaveBeenCalledTimes(4);
  });

  it("security checks: keys hashed, scoped, rate-limited in the shared store; links are per job and cannot reach other agents' files", async () => {
    await addSnapshot("a", colorSnap);
    await addSnapshot("b", colorSnap);
    const ka = (await call("POST", "/owner/keys", OWNER_KEY, { label: "agent-a", projects: ["a"] })).body.key as string;
    const kb = (await call("POST", "/owner/keys", OWNER_KEY, { label: "agent-b", projects: ["b"] })).body.key as string;
    // Hashed at rest: no stored value contains either key.
    const stored = JSON.stringify(await store.keys());
    expect(stored).not.toContain(ka);
    expect(stored).not.toContain(kb);
    expect((await store.keys()).find(k => k.label === "agent-a")!.hash).toBe(await sha256(ka));
    // Project-scoped: B cannot see or export A's project, even by name.
    expect((await call("GET", "/projects", kb)).body.map((p: { id: string }) => p.id)).toEqual(["b"]);
    expect((await call("POST", "/exports", kb, { items: [{ project: "a", journal: "dream" }] })).status).toBe(404);
    // A's finished job: B cannot read it, retry it, or use B's key on A's link; a link for one job does not open another.
    const [ja] = (await call("POST", "/exports", ka, { items: [{ project: "a", journal: "dream" }] })).body.jobs;
    const [jb] = (await call("POST", "/exports", kb, { items: [{ project: "b", journal: "dream" }] })).body.jobs;
    await settle();
    expect((await call("GET", "/exports/" + ja, kb)).status).toBe(404);
    expect((await call("POST", `/exports/${ja}/retry`, kb)).status).toBe(404);
    const tokenA = (await call("GET", "/exports/" + ja, ka)).body.download.split("/").pop();
    expect((await call("GET", `/files/${jb}/${tokenA}`)).status).toBe(404);
    expect((await call("GET", `/files/${ja}/${tokenA}`)).status).toBe(302);
    // Rate limit is counted in the store (shared by every server instance), per key.
    for (let i = 0; i < LIMITS.requestsPerMinute - 1; i++) await store.hit(await sha256(ka));
    expect((await call("GET", "/projects", ka)).status).toBe(429);
    expect((await call("GET", "/projects", kb)).status).toBe(200);
  });

  it("jobs survive a crashed render, the 30-day cap holds, and expired files are deleted on ordinary requests", async () => {
    await addSnapshot("c", colorSnap);
    const k = (await call("POST", "/owner/keys", OWNER_KEY, { label: "p", projects: ["c"] })).body.key;
    // A render whose server died: still "printing" long after; the next claim marks it failed so the agent can retry.
    const [first] = (await call("POST", "/exports", k, { items: [{ project: "c", journal: "dream" }] })).body.jobs;
    await settle();
    const stuck = "0123456789abcdef0123456789abcdef";
    await store.addJobs([{ ...(await store.job(first))!, id: stuck, status: "printing", result: null, expires_at: null }]);
    vi.useFakeTimers({ now: Date.now() + (LIMITS.staleSeconds + 5) * 1000, toFake: ["Date"] });
    await store.claim(LIMITS.staleSeconds);
    vi.useRealTimers();
    expect((await call("GET", "/exports/" + stuck, k)).body).toMatchObject({ status: "failed", error: "Timeout", phase: "printing" });
    expect((await call("POST", `/exports/${stuck}/retry`, k)).status).toBe(202);
    // 30-day cap: old renders still count after a day.
    vi.useFakeTimers({ now: Date.now() + 2 * 864e5, toFake: ["Date"] });
    expect(await store.rendersSince(864e5)).toBe(0);
    expect(await store.rendersSince(30 * 864e5)).toBe(3); // first job, the crashed one, and its retry
    vi.useRealTimers();
    // Expired file, no further exports: a plain status check still removes it.
    await settle();
    await work(deps);
    expect((await call("GET", "/exports/" + stuck, k)).body.status).toBe("ready");
    await store.update(stuck, { expires_at: new Date(Date.now() - 1000).toISOString() });
    resetCleanupTimer();
    await call("GET", "/projects", k);
    await settle();
    expect(store.files.has(`exports/${stuck}.pdf`)).toBe(false);
    expect((await store.job(stuck))!.status).toBe("expired");
  });
});
