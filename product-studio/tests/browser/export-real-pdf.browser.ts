/**
 * Sydni (Dec 18): "Please verify the complete export process using a real, artwork-heavy journal. Test actual
 * PDF generation without mocking window.print()." — and AI agents (headless Linux browsers) must be able to
 * export on their own.
 *
 * A fictional three-month daily planner, every page with a full-page watercolor background and floral corners,
 * exported three ways in a real (headless Linux) Chromium, nothing stubbed:
 *  1. Download PDF: the file is saved straight from the page (no print window) and checked — page count, exact
 *     page size, a full-page picture on every page, artwork actually painted (colors, not white).
 *  2. Print / Save PDF with the browser's real print engine: the real window.print() runs; just before it does,
 *     the test saves the same prepared pages through Chromium's own PDF printer (page.pdf), and checks page count,
 *     page size, text, embedded fonts and images.
 *  3. Failure and recovery: artwork that never arrives fails with a clear message within the time limit (never
 *     an endless "Preparing…"), and the next try succeeds once it arrives.
 */
import { openTab } from "./areas";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { readFileSync } from "node:fs";
import { createProject } from "../../src/presets/products/projectFactory";
import { withCovers } from "../../src/presets/bookRecipes";
import { addDaily } from "../../src/engines/recipe/pageBuilder";
import type { ProductProject } from "../../src/types/project";

let server: PreviewServer | undefined, browser: Browser, base: string;
beforeAll(async () => {
  server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
  base = server.resolvedUrls!.local[0];
  browser = await chromium.launch({ executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined, args: ["--no-proxy-server"] });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  if (server) await new Promise<void>((r) => server!.httpServer.close(() => r()));
});

const BLEED = 0.125;
function journal(): ProductProject {
  const p = createProject("planner", {
    name: "Artwork QA Planner",
    dimensions: { sizePresetId: "8.5x11", orientation: "portrait" },
    production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true, includeBleed: true },
    calendar: { startDate: "2027-01-01", endDate: "2027-03-31", weekStart: 1, sixRowMonths: true },
    recipe: { items: [], ordering: "chronological", structure: withCovers(addDaily([])) },
  } as never) as ProductProject;
  return {
    ...p,
    backgroundTheme: { style: "watercolor", assetId: "jcs-watercolor-abstract", placement: "full-page", scale: 1, opacity: 0.55, colorA: "primary", colorB: "secondary", colorC: "accent" },
    decorativeTheme: { ...p.decorativeTheme, style: "floral", assetId: "jcs-floral-corner", placement: "corners", scale: 1, opacity: 1, colorA: "primary", colorB: "secondary", colorC: "accent" },
  } as ProductProject;
}

async function context(): Promise<BrowserContext> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  // Some sandboxes stall on font files through their proxy; fetching them through Playwright avoids that (no effect elsewhere).
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, async (route) => route.fulfill({ response: await route.fetch() }).catch(() => route.abort()));
  return ctx;
}

async function openJournal(ctx: BrowserContext, p: ProductProject): Promise<Page> {
  const page = await ctx.newPage();
  await page.goto(base);
  await page.evaluate((p) => {
    localStorage.setItem(`dove-product-studio:v1:project:${p.id}`, JSON.stringify(p));
    localStorage.setItem("dove-product-studio:v1:index", JSON.stringify([{ id: p.id, name: p.name, productType: p.productType, sizePresetId: p.dimensions.sizePresetId, updatedAt: p.updatedAt, variantCount: 0 }]));
  }, p);
  await page.reload();
  await page.locator(".card", { hasText: p.name }).first().getByRole("button", { name: "Open", exact: true }).click();
  await page.waitForSelector(".ps-page--editor");
  await openTab(page, "export");
  await page.getByRole("button", { name: "Print / Save PDF…" }).first().click();
  return page;
}

async function expectedPages(page: Page): Promise<number> {
  const out = await page.getByTestId("export-output").textContent();
  return Number(out!.match(/(\d+) page\(s\)/)![1]);
}

/** The PDF, read with pdf.js: pages, their sizes in points, and what each draws. */
async function readPdf(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false, isEvalSupported: false }).promise;
  const pages: { w: number; h: number; images: number; text: string }[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n);
    const [x0, y0, x1, y1] = pg.view;
    const ops = await pg.getOperatorList();
    const images = ops.fnArray.filter((f: number) => f === pdfjs.OPS.paintImageXObject || f === pdfjs.OPS.paintInlineImageXObject).length;
    const text = (await pg.getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ");
    pages.push({ w: x1 - x0, h: y1 - y0, images, text });
  }
  return { count: doc.numPages, pages };
}

describe("Export a real artwork-heavy journal to an actual PDF", () => {
  it("Download PDF saves the file without any print window (headless Linux)", async () => {
    const ctx = await context();
    const page = await openJournal(ctx, journal());
    const expected = await expectedPages(page);
    expect(expected).toBeGreaterThan(90);
    // Whether the print window was ever asked for (it must not be).
    await page.evaluate(() => addEventListener("beforeprint", () => ((window as unknown as { printed: boolean }).printed = true)));
    const dialog = page.getByRole("dialog", { name: "Export" });
    const t0 = Date.now();
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 600_000 }), dialog.getByRole("button", { name: "Download PDF", exact: true }).click()]);
    const seconds = (Date.now() - t0) / 1000;
    expect(download.suggestedFilename()).toBe("Artwork QA Planner.pdf");
    const bytes = new Uint8Array(readFileSync((await download.path())!));

    await dialog.locator("[data-pdf-ready]").waitFor();
    expect(await dialog.locator("[data-save-pdf]").getAttribute("download")).toBe("Artwork QA Planner.pdf");
    expect(await page.evaluate(() => (window as unknown as { printed?: boolean }).printed)).toBeUndefined();

    const pdf = await readPdf(bytes);
    expect(pdf.count).toBe(expected);
    for (const p of pdf.pages) {
      expect(p.w).toBeCloseTo((8.5 + 2 * BLEED) * 72, 1);
      expect(p.h).toBeCloseTo((11 + 2 * BLEED) * 72, 1);
      expect(p.images).toBe(1);
    }
    // The artwork is painted: sample a few pages' JPEGs back in the browser and count non-white pixels.
    const jpegs: string[] = [];
    const raw = Buffer.from(bytes);
    for (let at = 0, k = 0; k < 4; k++) {
      at = raw.indexOf("/DCTDecode", at + 1);
      const start = raw.indexOf("stream\n", at) + 7;
      jpegs.push(raw.subarray(start, raw.indexOf("\nendstream", start)).toString("base64"));
    }
    const probe = await ctx.newPage();
    const painted = await probe.evaluate(async (list) => {
      const out: number[] = [];
      for (const b64 of list) {
        const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/jpeg" }));
        const c = new OffscreenCanvas(200, 260), x = c.getContext("2d")!;
        x.drawImage(bmp, 0, 0, 200, 260);
        const d = x.getImageData(0, 0, 200, 260).data;
        let colored = 0;
        for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 18) colored++;
        out.push(colored / (200 * 260));
      }
      return out;
    }, jpegs);
    for (const share of painted) expect(share).toBeGreaterThan(0.05);
    console.log(`[download-pdf] ${pdf.count} pages, ${(bytes.length / 1048576).toFixed(1)} MB, ${seconds.toFixed(1)} s, colored share ${painted.map((v) => v.toFixed(2)).join(", ")}`);
    await ctx.close();
  }, 900_000);

  it("Print / Save PDF: the real print call runs, and the browser's print engine makes the PDF", async () => {
    const ctx = await context();
    const page = await openJournal(ctx, journal());
    const expected = await expectedPages(page);
    // Not a stub: the real window.print() still runs. Just before it does, the prepared pages are printed to PDF
    // through Chromium's own print engine (what "Save as PDF" uses).
    let pdfBytes: Buffer | null = null;
    await page.exposeBinding("__savePrintPdf", async ({ page }) => {
      pdfBytes = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    });
    await page.evaluate(() => {
      const real = window.print.bind(window);
      const w = window as unknown as { __savePrintPdf: () => Promise<void>; events: string[] };
      w.events = [];
      addEventListener("beforeprint", () => w.events.push("beforeprint"));
      addEventListener("afterprint", () => w.events.push("afterprint"));
      window.print = () => { void w.__savePrintPdf().then(() => { w.events.push("real-print"); real(); w.events.push("real-print-returned"); }); };
    });
    const dialog = page.getByRole("dialog", { name: "Export" });
    const t0 = Date.now();
    await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).click();
    // The real print call ran (headless Chromium reports printing finished at once); the dialog returns to its start, never stuck.
    await page.waitForFunction(() => (window as unknown as { events: string[] }).events.includes("real-print-returned"), null, { timeout: 600_000 });
    await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).waitFor();
    const seconds = (Date.now() - t0) / 1000;
    expect(pdfBytes).not.toBeNull();
    const bytes = new Uint8Array(pdfBytes!);
    if (process.env.KEEP_PDF) (await import("node:fs")).writeFileSync(process.env.KEEP_PDF, bytes);
    const pdf = await readPdf(bytes);
    expect(pdf.count).toBe(expected);
    console.log("[print-engine-pdf] images per page:", pdf.pages.map((p) => p.images).join(","));
    for (const p of pdf.pages) {
      expect(p.w).toBeCloseTo((8.5 + 2 * BLEED) * 72, 0);
      expect(p.h).toBeCloseTo((11 + 2 * BLEED) * 72, 0);
    }
    // Every inside page carries the watercolor picture (the covers draw their spots as SVG patterns, not pictures).
    for (const p of pdf.pages.slice(1, -1)) expect(p.images).toBeGreaterThan(0);
    const all = pdf.pages.map((p) => p.text).join(" ");
    expect(all).toMatch(/January/);
    expect(all).toMatch(/March/);
    const raw = Buffer.from(bytes).toString("latin1");
    expect(raw).toMatch(/\/FontFile[23]?/);
    console.log(`[print-engine-pdf] ${pdf.count} pages, ${(bytes.length / 1048576).toFixed(1)} MB, ${seconds.toFixed(1)} s, fonts embedded: ${(raw.match(/\/FontFile/g) ?? []).length}`);
    await ctx.close();
  }, 900_000);

  it("artwork that never arrives fails clearly within the limit, and the next try succeeds", async () => {
    const ctx = await context();
    const page = await openJournal(ctx, journal());
    // Short limits for the test; the real ones are 45 s per artwork.
    await page.evaluate(() => ((window as unknown as { __psExportLimits: object }).__psExportLimits = { rasterMs: 1500, pagesMs: 4000 }));
    // The watercolor's layer files never answer.
    let hold = true;
    await page.route(/assets\/layer-\d\d-/, async (route) => { if (hold) return; await route.continue(); });
    const dialog = page.getByRole("dialog", { name: "Export" });
    // A fresh page load so nothing is cached in memory.
    await page.reload();
    await page.evaluate(() => ((window as unknown as { __psExportLimits: object }).__psExportLimits = { rasterMs: 1500, pagesMs: 4000 }));
    await page.locator(".card", { hasText: "Artwork QA Planner" }).first().getByRole("button", { name: "Open", exact: true }).click();
    await page.waitForSelector(".ps-page--editor");
    await openTab(page, "export");
    await page.getByRole("button", { name: "Print / Save PDF…" }).first().click();
    const t0 = Date.now();
    await dialog.getByRole("button", { name: "Download PDF", exact: true }).click();
    const error = dialog.locator(".issue--error", { hasText: "Not exported" });
    await error.waitFor({ timeout: 30_000 });
    expect(Date.now() - t0).toBeLessThan(20_000);
    expect(await error.textContent()).toMatch(/Abstract watercolor artwork took longer than 2 seconds/);
    // Nothing is stuck: both buttons are ready again.
    expect(await dialog.getByRole("button", { name: "Download PDF", exact: true }).isEnabled()).toBe(true);
    expect(await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).isEnabled()).toBe(true);
    // The artwork arrives; the next try makes the PDF.
    hold = false;
    await page.unroute(/assets\/layer-\d\d-/);
    await page.evaluate(() => ((window as unknown as { __psExportLimits?: object }).__psExportLimits = undefined));
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 600_000 }), dialog.getByRole("button", { name: "Download PDF", exact: true }).click()]);
    expect((await readPdf(new Uint8Array(readFileSync((await download.path())!)))).count).toBeGreaterThan(90);
    await ctx.close();
  }, 900_000);
});
