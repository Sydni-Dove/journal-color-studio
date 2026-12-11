/** Download PDF: the export dialog saves real PDF files with no print window (so assistants can export too). */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { readFile } from "node:fs/promises";
import { meetingsWithGodBook } from "../../src/presets/bookRecipes";
import { createProject } from "../../src/presets/products/projectFactory";

let server: PreviewServer | undefined, browser: Browser, base: string;
beforeAll(async () => {
  if (process.env.QA_BASE_URL) base = process.env.QA_BASE_URL;
  else {
    server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
    base = server.resolvedUrls!.local[0];
  }
  browser = await chromium.launch({ executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  if (server) await new Promise<void>((r) => server!.httpServer.close(() => r()));
});

describe("Download PDF", () => {
  it("saves Print shop, Letter and A4 PDFs at the right sheet sizes, with no print window", async () => {
    const p = createProject("planner", {
      name: "Download QA", dimensions: { sizePresetId: "8.5x11", orientation: "portrait" },
      production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true },
      calendar: { startDate: "2027-01-29", endDate: "2027-01-31", weekStart: 1, sixRowMonths: true },
      recipe: { items: [], ordering: "chronological", structure: meetingsWithGodBook(true) },
      layoutOptions: { showPageNumbers: true },
    });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true });
    const page = await ctx.newPage();
    let printed = false;
    await page.exposeFunction("__printed", () => { printed = true; });
    await page.addInitScript(() => { window.print = () => (window as unknown as { __printed: () => void }).__printed(); });
    await page.goto(base);
    await page.evaluate((p) => {
      localStorage.setItem(`dove-product-studio:v1:project:${p.id}`, JSON.stringify(p));
      localStorage.setItem("dove-product-studio:v1:index", JSON.stringify([{ id: p.id, name: p.name, productType: p.productType, sizePresetId: p.dimensions.sizePresetId, updatedAt: p.updatedAt, variantCount: 0 }]));
    }, p);
    await page.reload();
    await page.locator(".card", { hasText: p.name }).first().getByRole("button", { name: "Open", exact: true }).click();
    await page.waitForSelector(".ps-page--editor");
    await page.getByRole("button", { name: "Export", exact: true }).first().click();
    const all = page.getByTestId("export-download-all");
    await expect.poll(() => all.isEnabled(), { timeout: 30_000 }).toBe(true);
    const downloads: { name: string; path: string }[] = [];
    page.on("download", async (d) => downloads.push({ name: d.suggestedFilename(), path: (await d.path())! }));
    await all.click();
    await expect.poll(() => downloads.length, { timeout: 120_000 }).toBe(3);
    await expect.poll(() => page.getByTestId("export-download-status").count()).toBe(0);
    expect(downloads.map((d) => d.name)).toEqual(["Download QA - Print shop.pdf", "Download QA - Letter.pdf", "Download QA - A4.pdf"]);
    for (const d of downloads) {
      const bytes = await readFile(d.path);
      expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
      const boxes = [...bytes.toString("latin1").matchAll(/\/MediaBox \[([^\]]+)\]/g)].map((m) => m[1].trim().split(/\s+/).map(Number));
      expect(boxes.length).toBeGreaterThan(1);
      const [, , w, h] = boxes[0];
      if (d.name.includes("A4")) expect([Math.round(w), Math.round(h)]).toEqual([595, 842]);
      else expect([Math.round(w), Math.round(h)]).toEqual([612, 792]);
    }
    expect(printed).toBe(false);
    await ctx.close();
  }, 240_000);
});
