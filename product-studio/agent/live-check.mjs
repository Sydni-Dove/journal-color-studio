#!/usr/bin/env node
/**
 * Live end-to-end check of the hosted agent export API (fictional content only).
 *
 *   DOVE_AGENT_URL=https://<preview>/api/agent   base of the preview deployment
 *   DOVE_SHARE_URL=https://<preview>/?_vercel_share=…   optional: temporary Vercel share link (sets a login cookie)
 *   DOVE_BYPASS=…                                 optional: automation bypass secret (only once approved)
 *   OWNER_KEY=…                                   a temporary owner key, revoked at the end
 *   PLANNER_JSON=path                             optional: a fictional Product Studio project file
 *   OUT=dir                                       where to save the PDFs
 *
 * Checks: configured + which store, auth required, project scope, cross-agent denial,
 * render → storage → download (sha256 + page count via pdf-lib), revoke stops keys and links.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";

const BASE = process.env.DOVE_AGENT_URL.replace(/\/$/, "");
const OWNER = process.env.OWNER_KEY;
const OUT = process.env.OUT || ".";
const results = [];
let cookie = "";

const ok = (name, cond, detail = "") => { results.push({ name, pass: !!cond, detail }); console.log((cond ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : "")); };
const headers = (key, extra = {}) => ({
  ...(key ? { authorization: "Bearer " + key } : {}),
  ...(cookie ? { cookie } : {}),
  ...(process.env.DOVE_BYPASS ? { "x-vercel-protection-bypass": process.env.DOVE_BYPASS } : {}),
  ...extra,
});
async function call(method, path, key, body) {
  const r = await fetch(BASE + path, { method, redirect: "manual", headers: headers(key, body ? { "content-type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, body: json, location: r.headers.get("location") };
}

if (process.env.DOVE_SHARE_URL) {
  const r = await fetch(process.env.DOVE_SHARE_URL, { redirect: "manual" });
  cookie = (r.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error("Share link set no cookie (status " + r.status + ")");
}

const health = await call("GET", "/health");
ok("API reports configured", health.body?.configured === true, JSON.stringify(health.body));
ok("uses the export-only project", health.body?.store === "byxdbhbxliwpjhlaxlyb", health.body?.store);
ok("runs as preview", health.body?.env === "preview");

ok("no key is refused", (await call("GET", "/projects")).status === 401);
ok("made-up key is refused", (await call("GET", "/projects", "dak_" + "x".repeat(43))).status === 401);

const stamp = Date.now().toString(36);
const snaps = [["live-color-" + stamp, { name: "fictional-prayer-journal", journal: "prayer" }]];
if (process.env.PLANNER_JSON) snaps.push(["live-planner-" + stamp, JSON.parse(readFileSync(process.env.PLANNER_JSON, "utf8"))]);
const otherId = "live-other-" + stamp;
snaps.push([otherId, { name: "fictional-dream-journal", journal: "dream" }]);
for (const [id, data] of snaps) {
  const up = await call("POST", "/owner/snapshots", OWNER, { id });
  const put = await fetch(up.body.upload, { method: "PUT", headers: { "content-type": "application/json", "x-upsert": "true" }, body: JSON.stringify(data) });
  const c = await call("POST", `/owner/snapshots/${id}/commit`, OWNER);
  ok("owner adds snapshot " + id, up.status === 201 && put.ok && c.status === 201, `${up.status}/${put.status}/${c.status}`);
}
const ids = snaps.map(s => s[0]).filter(i => i !== otherId);
const A = (await call("POST", "/owner/keys", OWNER, { label: "live-agent-a-" + stamp, projects: ids })).body.key;
const B = (await call("POST", "/owner/keys", OWNER, { label: "live-agent-b-" + stamp, projects: [otherId] })).body.key;
ok("two agent keys issued", A?.startsWith("dak_") && B?.startsWith("dak_"));

const pa = (await call("GET", "/projects", A)).body?.map(p => p.id) ?? [];
ok("agent A sees only its projects", ids.every(i => pa.includes(i)) && pa.length === ids.length, pa.join(","));
ok("agent B sees only its own project", JSON.stringify((await call("GET", "/projects", B)).body?.map(p => p.id)) === JSON.stringify([otherId]));
ok("agent B cannot export A's project", (await call("POST", "/exports", B, { items: [{ project: ids[0], journal: "prayer", part: "cover" }] })).status === 404);
ok("agent key cannot use owner endpoints", [401, 403].includes((await call("GET", "/owner/keys", A)).status));

const items = [{ project: ids[0], journal: "prayer", palette: "Berry Pink", arrangement: 1, part: "cover" }];
if (ids[1]) items.push({ project: ids[1], palette: "dove-coral", arrangement: 2 });
const sub = await call("POST", "/exports", A, { items });
ok("export accepted", sub.status === 202, JSON.stringify(sub.body));
mkdirSync(OUT, { recursive: true });
const links = [];
for (const id of sub.body.jobs) {
  let s; const t0 = Date.now();
  do { await new Promise(r => setTimeout(r, 5000)); s = (await call("GET", "/exports/" + id, A)).body; } while (s && !["ready", "failed", "cancelled"].includes(s.status) && Date.now() - t0 < 420_000);
  ok("job ready " + id, s?.status === "ready", s?.status === "ready" ? `${s.pages} pages, ${(s.bytes / 1e6).toFixed(1)} MB, ${Math.round((Date.now() - t0) / 1000)} s` : JSON.stringify(s));
  if (s?.status !== "ready") continue;
  ok("B cannot read A's job", (await call("GET", "/exports/" + id, B)).status === 404);
  const path = s.download.slice(s.download.indexOf("/files/"));
  const d = await call("GET", path);
  ok("download link redirects to a signed private URL", d.status === 302 && /\/storage\/v1\/object\/sign\/agent-exports\//.test(d.location ?? "") && d.location.includes("byxdbhbxliwpjhlaxlyb"), (d.location ?? "").split("?")[0].replace(/^https:\/\//, ""));
  const bytes = new Uint8Array(await (await fetch(d.location)).arrayBuffer());
  const sha = createHash("sha256").update(bytes).digest("hex");
  const doc = await PDFDocument.load(bytes);
  ok("PDF checksum matches", sha === s.sha256);
  ok("PDF page count matches", doc.getPageCount() === s.pages, `${doc.getPageCount()} pages, ${Math.round(doc.getPage(0).getWidth())}×${Math.round(doc.getPage(0).getHeight())} pt`);
  writeFileSync(join(OUT, s.filename), bytes);
  links.push(path);
}
ok("B cannot use A's link token on its own job id", (await call("GET", links[0]?.replace(/\/files\/[^/]+\//, "/files/" + "0".repeat(32) + "/") ?? "/files/x/y")).status === 404);

// Signed storage URL issued BEFORE revocation: does revoking the key stop it, or only new ones?
const pre = await call("GET", links[0]);
const issuedAt = Date.now();
const preUrl = pre.location;
const rv = await call("POST", "/owner/keys/revoke", OWNER, { label: "live-agent-a-" + stamp });
const afterRevoke = (await fetch(preUrl)).status;
console.log(`INFO signed URL issued before revoke, fetched ${Date.now() - issuedAt} ms after issue (right after revoke): HTTP ${afterRevoke}`);
results.push({ name: "signed URL right after revoke (observed)", pass: true, detail: "HTTP " + afterRevoke });
ok("owner revokes agent A", rv.status === 200, JSON.stringify(rv.body));
ok("revoked key is refused", (await call("GET", "/projects", A)).status === 401);
ok("revoked key's download links stop", links.length > 0 && (await Promise.all(links.map(l => call("GET", l)))).every(r => r.status !== 302));

const wait = issuedAt + 125_000 - Date.now();
if (wait > 0) await new Promise(r => setTimeout(r, wait));
const afterExpiry = await fetch(preUrl);
console.log(`INFO same signed URL ${Math.round((Date.now() - issuedAt) / 1000)} s after issue (link life 120 s): HTTP ${afterExpiry.status} ${(await afterExpiry.text()).slice(0, 120)}`);
ok("signed URL stops after its 120 s life", afterExpiry.status >= 400, "HTTP " + afterExpiry.status);

await call("POST", "/owner/keys/revoke", OWNER, { label: "live-agent-b-" + stamp });
for (const id of [...ids, otherId]) await call("DELETE", "/owner/snapshots/" + id, OWNER);
const act = (await call("GET", "/owner/activity", OWNER)).body?.map(e => e.event) ?? [];
ok("activity log recorded the run", ["ready", "download"].every(e => act.includes(e)));

writeFileSync(join(OUT, "live-check.json"), JSON.stringify({ at: new Date().toISOString(), base: BASE.replace(/^https:\/\//, ""), results }, null, 1));
const failed = results.filter(r => !r.pass).length;
console.log(failed ? `${failed} FAILED` : `ALL ${results.length} PASSED`);
process.exit(failed ? 1 : 0);
