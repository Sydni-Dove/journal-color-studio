/**
 * The whole Meetings With God planner printed to PDF (Sydni, Dec 12, 2026): one PDF page per book page, the end cover
 * last, and no blank page after it.
 */
import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { projectFromTemplate } from "../../src/components/wizard/BookTemplates";
import { BOOK_TEMPLATES } from "../../src/presets/layouts/recipePresets";
import { resolveDocument } from "../../src/engines/document/resolve";

let server: PreviewServer | undefined, browser: Browser, base: string;
beforeAll(async () => {
  server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
  base = server.resolvedUrls!.local[0];
  browser = await chromium.launch({ executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined });
}, 60_000);
afterAll(async () => { await browser?.close(); if (server) await new Promise<void>((r) => server!.httpServer.close(() => r())); });

it("the whole planner prints one PDF page per page, the end cover last, nothing after it", async () => {
  const t = BOOK_TEMPLATES.find((x) => x.id === "book-meetings-with-god-daily")!;
  const p = projectFromTemplate(t, { sizeId: "8.5x11", bindingId: "", weekStart: 0, year: 2027 } as never, { startDate: "2026-12-27", endDate: "2027-01-31" });
  p.name = "PDF QA";
  p.production = { ...p.production, includeBleed: true };
  p.layoutOptions = { ...p.layoutOptions, writingTitle: { style: "pageTitle", rule: true, sizePt: 22 } };
  const doc = resolveDocument(p);
  const pages = doc.recipe.pages.length;
  expect(doc.recipe.pages[pages - 1].layoutId).toBe("back-cover-page");
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  await page.goto(base);
  await page.evaluate((p) => {
    localStorage.setItem(`dove-product-studio:v1:project:${p.id}`, JSON.stringify(p));
    localStorage.setItem("dove-product-studio:v1:index", JSON.stringify([{ id: p.id, name: p.name, productType: p.productType, sizePresetId: p.dimensions.sizePresetId, updatedAt: p.updatedAt, variantCount: 0 }]));
  }, p);
  await page.reload();
  await page.locator(".card", { hasText: "PDF QA" }).first().getByRole("button", { name: "Open", exact: true }).click();
  await page.waitForSelector(".ps-page--editor");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  const whole = dialog.getByRole("button", { name: "Whole product", exact: true });
  if (await whole.count()) await whole.click();
  // Keep what was sent to the printer (the app clears it once printing starts), then print that to PDF.
  await page.evaluate(() => { window.print = () => { (window as unknown as { printed: string }).printed = document.getElementById("print-root")!.innerHTML; }; });
  await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!(window as unknown as { printed?: string }).printed), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => { document.getElementById("print-root")!.innerHTML = (window as unknown as { printed: string }).printed; });
  expect(await page.locator("#print-root .ps-print-sheet").count()).toBe(pages);
  expect(await page.locator("#print-root .ps-print-sheet--last").count()).toBe(1);
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  // The page tree's own count (Chrome compresses the page objects, so they can't be counted one by one).
  const count = Math.max(...[...pdf.toString("latin1").matchAll(/\/Type\s*\/Pages[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages/g)].map((m) => Number(m[1] ?? m[2])), 0);
  expect(count).toBe(pages);
}, 240_000);
