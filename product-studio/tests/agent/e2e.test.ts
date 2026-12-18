/**
 * Real end to end, no stand-ins: the agent API in memory, a real headless Chromium, the built
 * Product Studio (run `npx vite build` first) and the live Journal Color Studio page files (read only).
 * Fictional content only. Slow, so it runs only with AGENT_E2E=1 and CHROMIUM_PATH set:
 *   npx vite build && AGENT_E2E=1 CHROMIUM_PATH=/opt/pw-browsers/chromium npx vitest run tests/agent/e2e.test.ts
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { handle, sha256, type Deps } from "../../server/agent/core";
import { memoryStore } from "../../server/agent/store";

const run = process.env.AGENT_E2E === "1" && !!process.env.CHROMIUM_PATH;
const BASE = "https://local.test/api/agent";

describe.runIf(run)("agent export, real browser", () => {
  it("an agent exports a Product Studio planner and a Color Studio cover, then downloads and checks both", async () => {
    const store = memoryStore();
    const pending: Promise<unknown>[] = [];
    const deps: Deps = {
      store, base: BASE, background: p => void pending.push(p),
      renderOptions: () => ({
        productRoot: join(process.cwd(), "dist"),
        colorOrigin: process.env.AGENT_COLOR_ORIGIN || "https://journal-color-studio.vercel.app",
        launch: () => chromium.launch({ executablePath: process.env.CHROMIUM_PATH }),
      }),
    };
    const call = async (method: string, path: string, key?: string, body?: unknown) => {
      const r = await handle(new Request(BASE + path, { method, headers: key ? { authorization: "Bearer " + key } : {}, body: body === undefined ? undefined : JSON.stringify(body) }), path, deps);
      return { status: r.status, body: r.status === 302 ? r.headers.get("location") : await r.json() };
    };
    const owner = "owner-e2e-" + createHash("sha256").update(String(Math.random())).digest("hex");
    await store.addKey({ hash: await sha256(owner), label: "owner-e2e", role: "owner", projects: [] });

    const planner = JSON.parse(execFileSync("node_modules/.bin/vite-node", ["tests/browser/sample.ts"], { encoding: "utf8" }));
    const colors = { name: "fictional-prayer-journal", journal: "prayer" };
    for (const [id, data] of [["planner", planner], ["prayer", colors]] as const) {
      await call("POST", "/owner/snapshots", owner, { id });
      await store.put(`snapshots/${id}.json`, new TextEncoder().encode(JSON.stringify(data)), "application/json");
      expect((await call("POST", `/owner/snapshots/${id}/commit`, owner)).status).toBe(201);
    }
    const key = (await call("POST", "/owner/keys", owner, { label: "e2e-agent", projects: ["planner", "prayer"] })).body.key;

    const t0 = Date.now();
    const { jobs } = (await call("POST", "/exports", key, { items: [
      { project: "Artwork QA Planner", palette: "dove-coral", arrangement: 2 },
      { project: "prayer", journal: "prayer", palette: "Berry Pink", arrangement: 1, part: "cover" },
    ] })).body;
    while (pending.length) await pending.shift();
    const results = [];
    for (const id of jobs) {
      const s = (await call("GET", "/exports/" + id, key)).body;
      expect(s.status, JSON.stringify(s)).toBe("ready");
      const link = (await call("GET", s.download.slice(BASE.length))).body as string;
      const path = decodeURIComponent(/^memory:\/\/([^?]+)/.exec(link)![1]);
      const bytes = store.files.get(path)!;
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(s.sha256);
      const doc = await PDFDocument.load(bytes);
      expect(doc.getPageCount()).toBe(s.pages);
      if (process.env.AGENT_E2E_OUT) writeFileSync(join(process.env.AGENT_E2E_OUT, s.filename), bytes);
      results.push({ id, filename: s.filename, pages: s.pages, size: `${s.widthPt}x${s.heightPt}pt`, fonts: s.fonts, images: s.images, mb: +(s.bytes / 1e6).toFixed(1) });
    }
    console.log(JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), results }, null, 1));
    expect(results[0].pages).toBeGreaterThan(80);
    expect(results[0].fonts).toBeGreaterThan(0);
    expect(results[1].pages).toBeGreaterThan(0);
    expect(results[1].images).toBeGreaterThan(0);
    const events = (await call("GET", "/owner/activity", owner)).body.map((e: { event: string }) => e.event);
    expect(events).toEqual(expect.arrayContaining(["ready", "download", "validating"]));
  }, 600_000);
});
