/**
 * Renders one export in a real headless Chromium — the same steps a person takes, ported from
 * Codex's agent/render.py:
 *   Product Studio: the built app (dist/, bundled with this function) opens the saved project,
 *   Export → Print / Save PDF, then Chromium's own PDF printer (vector text, embedded fonts).
 *   Color Studio: the live Journal Color Studio files (read only) with a small bridge that picks the
 *   palette and arrangement, then the studio's own Cover / Interior / Whole book PDF buttons.
 * Every page request goes to https://studio.invalid/ and is answered from an allowlist; nothing
 * else is reachable from the page except Google Fonts.
 */
import { readFile, stat } from "node:fs/promises";
import { join, normalize, extname, sep } from "node:path";
import type { Browser, Page, Route } from "playwright-core";
import type { Spec } from "./store.js";

export const ORIGIN = "https://studio.invalid/";
const ALLOWED = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".woff2", ".woff", ".ttf", ".otf", ".css", ".js", ".mjs", ".html", ".json", ".pdf", ".ico", ".gif"]);
const TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".gif": "image/gif",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf", ".css": "text/css", ".js": "text/javascript",
  ".mjs": "text/javascript", ".html": "text/html; charset=utf-8", ".json": "application/json", ".pdf": "application/pdf", ".ico": "image/x-icon",
};

export const BRIDGE = `
window.agentPalette = async ({palette,arrangement}) => {
  if(palette){
    const pl = palettesFor(state.journal).find(p=>p.name===palette);
    if(!pl || arrangement>paletteVariations(pl,designType(state)).length)
      throw Error('Unknown palette or arrangement');
    state.paletteVar=null;
    for(let i=0;i<arrangement;i++) applyPaletteClick(pl);
  }
  state.quality='print';
  await Promise.all([state.coverFont,state.headingFont,state.bodyFont].map(ensureFont));
  await document.fonts.ready;
  await Promise.all([...loading.values()]);
  return pageList(state);
};
`;
const BRIDGE_AT = "  function applyPaletteClick(pl)";

export type RenderOptions = {
  /** Built Product Studio (dist/). */
  productRoot: string;
  /** Journal Color Studio origin the page files are read from, e.g. https://journal-color-studio.vercel.app */
  colorOrigin: string;
  launch: () => Promise<Browser>;
  stage: (s: string) => Promise<void>;
  /** Abort signal for the whole render. */
  signal: AbortSignal;
};
export type Rendered = { pdf: Uint8Array; pages: number; product: boolean };

/** Thrown with a short, safe message that is shown to the agent. */
export class RenderError extends Error {}

export async function render(snapshot: Record<string, unknown>, spec: Spec, o: RenderOptions): Promise<Rendered> {
  const { _agentFiles: rawFiles, ...project } = snapshot as { _agentFiles?: { id: string; name: string; data: string }[] } & Record<string, unknown>;
  const files = rawFiles ?? [];
  const product = "productType" in project;
  const missing = new Set<string>();
  const cache = new Map<string, { body: Buffer; type: string }>();

  async function fromColor(path: string) {
    const hit = cache.get(path);
    if (hit) return hit;
    const r = await fetch(new URL(path, o.colorOrigin), { signal: o.signal, redirect: "error" });
    if (!r.ok) return null;
    let body = Buffer.from(await r.arrayBuffer());
    const type = TYPES[extname(path).toLowerCase()] ?? r.headers.get("content-type") ?? "application/octet-stream";
    if (path === "/" || path === "/index.html") {
      const html = body.toString("utf8");
      if (!html.includes(BRIDGE_AT)) throw new RenderError("Color Studio changed: palette bridge point not found");
      body = Buffer.from(html.replace(BRIDGE_AT, BRIDGE + BRIDGE_AT));
    }
    const out = { body, type };
    cache.set(path, out);
    return out;
  }

  async function fromProduct(path: string) {
    const rel = normalize(decodeURIComponent(path).replace(/^\/+/, "") || "index.html");
    if (rel.startsWith("..") || rel.split(sep).some(p => p.startsWith("."))) return null;
    const full = join(o.productRoot, rel);
    if (!full.startsWith(o.productRoot + sep)) return null;
    try { if (!(await stat(full)).isFile()) return null; } catch { return null; }
    return { body: await readFile(full), type: TYPES[extname(full).toLowerCase()] ?? "application/octet-stream" };
  }

  async function route(r: Route) {
    const req = r.request();
    const url = new URL(req.url());
    if (url.protocol === "https:" && (url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com")) {
      try {
        const res = await fetch(url, { headers: { "user-agent": req.headers()["user-agent"] ?? "" }, signal: o.signal });
        if (res.ok) return await r.fulfill({ body: Buffer.from(await res.arrayBuffer()), contentType: res.headers.get("content-type") ?? "text/css", headers: { "access-control-allow-origin": "*" } });
      } catch { /* counted below */ }
      missing.add("font");
      return r.abort();
    }
    if (req.url() === ORIGIN + "seed.html") return r.fulfill({ body: "<html></html>", contentType: "text/html" });
    const ext = extname(url.pathname).toLowerCase();
    const ok = url.origin + "/" === ORIGIN && (url.pathname === "/" || ALLOWED.has(ext));
    const hit = ok ? await (product ? fromProduct(url.pathname) : fromColor(url.pathname)).catch(e => { if (e instanceof RenderError) throw e; return null; }) : null;
    if (!hit) {
      if (["image", "font"].includes(req.resourceType())) missing.add("asset");
      return r.abort();
    }
    return r.fulfill({ body: hit.body, contentType: hit.type });
  }

  const browser = await o.launch();
  const stop = () => void browser.close().catch(() => {});
  o.signal.addEventListener("abort", stop, { once: true });
  try {
    const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: true });
    const page = await context.newPage();
    await page.route("**/*", route);
    if (files.length) await seed(page, product, files);
    await page.addInitScript(project => {
      const p = project as { productType?: string; id: string; dimensions: { sizePresetId: string } };
      if (p.productType) {
        const k = "dove-product-studio:v1:";
        localStorage.setItem(k + "project:" + p.id, JSON.stringify(p));
        localStorage.setItem(k + "index", JSON.stringify([{ ...p, sizePresetId: p.dimensions.sizePresetId, variantCount: 0 }]));
      } else localStorage.setItem("dove-marble-studio", JSON.stringify(p));
    }, project);
    await page.goto(ORIGIN, { waitUntil: "domcontentloaded" });
    await o.stage("preparing");
    let pdf: Uint8Array;
    let count: number;
    if (product) {
      await page.locator(".card").first().getByRole("button", { name: "Open", exact: true }).click();
      await page.locator('.editor-tab[data-tab="export"]').click();
      await page.getByRole("button", { name: "Print / Save PDF…" }).first().click();
      const text = await page.getByTestId("export-output").innerText();
      const m = /(\d+) page\(s\)/.exec(text);
      if (!m) throw new RenderError("Export summary not found");
      count = Number(m[1]);
      await page.evaluate(() => { (window as unknown as { print: () => void }).print = () => { (window as unknown as { agentReady: boolean }).agentReady = true; }; });
      await page.getByRole("dialog", { name: "Export" }).getByRole("button", { name: "Print / Save PDF", exact: true }).click();
      await page.waitForFunction(() => (window as unknown as { agentReady?: boolean }).agentReady === true, null, { timeout: 120_000 });
      await o.stage("printing");
      pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    } else {
      await page.waitForSelector("#loading.hidden", { state: "attached", timeout: 60_000 });
      await page.selectOption("#journal", spec.journal!);
      const pages = await page.evaluate(s => (window as unknown as { agentPalette: (s: unknown) => Promise<string[]> }).agentPalette(s), spec).catch(e => {
        throw new RenderError(String(e).includes("Unknown palette") ? "Unknown palette or arrangement for this journal" : "Color Studio could not prepare the design");
      });
      const covers = pages.filter(t => t === "cover" || t === "back").length;
      count = { whole: pages.length, cover: covers, interior: pages.length - covers }[spec.part];
      if (!count) throw new RenderError("Nothing to export for that part");
      await o.stage("printing");
      const button = { whole: "exportBookPdf", cover: "exportCoverPdf", interior: "exportPdf" }[spec.part];
      // With the interior-preview repair (PR #24) a planner page that cannot load shows #pageError
      // instead of hanging: stop at once with its message rather than waiting out the timeout.
      const pageError = page.waitForSelector("#pageError:not([hidden])", { state: "visible", timeout: 180_000 })
        .then(async el => { throw new RenderError("Color Studio: " + ((await el?.innerText().catch(() => "")) || "a page could not load").replace(/\s+/g, " ").slice(0, 200)); });
      pageError.catch(() => {});
      const [download] = await Promise.race([
        Promise.all([page.waitForEvent("download", { timeout: 180_000 }), page.evaluate(b => document.getElementById(b)!.click(), button)]),
        pageError,
      ]);
      const path = await download.path();
      pdf = new Uint8Array(await readFile(path));
    }
    if (missing.size) throw new RenderError("Missing " + [...missing].sort().join(" and "));
    return { pdf, pages: count, product };
  } finally {
    o.signal.removeEventListener("abort", stop);
    await browser.close().catch(() => {});
  }
}

async function seed(page: Page, product: boolean, files: { id: string; name: string; data: string }[]) {
  await page.goto(ORIGIN + "seed.html");
  await page.evaluate(async ([product, files]) => {
    const db = await new Promise<IDBDatabase>((ok, bad) => {
      const req = indexedDB.open(product ? "dove-product-studio-artwork" : "dove-studio-uploads", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("files", product ? {} : { keyPath: "id" });
      req.onsuccess = () => ok(req.result);
      req.onerror = bad;
    });
    for (const { id, name, data } of files) {
      if (!data.startsWith("data:image/")) throw Error("Invalid image");
      const blob = await (await fetch(data)).blob();
      await createImageBitmap(blob);
      await new Promise((ok, bad) => {
        const tx = db.transaction("files", "readwrite"), store = tx.objectStore("files");
        if (product) store.put(blob, id); else store.put({ id, name, blob });
        tx.oncomplete = ok;
        tx.onabort = bad;
      });
    }
    db.close();
  }, [product, files] as const);
}
