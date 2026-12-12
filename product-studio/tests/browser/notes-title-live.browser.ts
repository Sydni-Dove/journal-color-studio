/** Meetings With God planner (Sydni, Dec 12, 2026): the Notes title controls change the page, and a typed size applies without leaving the box. */
import { openArea, openSection } from "./areas";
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
it("Notes page title: Page title style, line, position, and a typed size that applies by itself", async () => {
  const t = BOOK_TEMPLATES.find((x) => x.id === "book-meetings-with-god-daily")!;
  const p = projectFromTemplate(t, { sizeId: "8.5x11", bindingId: "", weekStart: 0, year: 2027 } as never, { startDate: "2026-12-27", endDate: "2027-01-31" });
  p.name = "MWG QA";
  const notesAt = resolveDocument(p).recipe.pages.findIndex((pg) => pg.layoutId === "notes-page") + 1;
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(base);
  await page.evaluate((p) => {
    localStorage.setItem(`dove-product-studio:v1:project:${p.id}`, JSON.stringify(p));
    localStorage.setItem("dove-product-studio:v1:index", JSON.stringify([{ id: p.id, name: p.name, productType: p.productType, sizePresetId: p.dimensions.sizePresetId, updatedAt: p.updatedAt, variantCount: 0 }]));
  }, p);
  await page.reload();
  await page.locator(".card", { hasText: "MWG QA" }).first().getByRole("button", { name: "Open", exact: true }).click();
  await page.waitForSelector(".ps-page--editor");
  const num = page.locator('input[aria-label="Page number"]');
  await num.fill(String(notesAt)); await num.press("Enter");
  const heading = page.locator('.ps-page--editor [data-node="journal-heading"]');
  await heading.waitFor();
  await openArea(page, "layout");
  const panel = await openSection(page, /^Page title$/);
  await panel.getByRole("button", { name: "Page title", exact: true }).click();
  await panel.getByRole("checkbox", { name: "Line under the title" }).check();
  await panel.getByRole("button", { name: "Center", exact: true }).click();
  await expect.poll(() => heading.evaluate((e) => getComputedStyle(e).textAlign)).toBe("center");
  await expect.poll(() => page.locator('.ps-page--editor [data-node="journal-heading-rule"]').count()).toBe(1);
  await panel.getByLabel(/^Size/).fill("22");
  // Typed and left in the box (no Tab, no Enter): it still applies.
  await expect.poll(() => heading.evaluate((e) => e.style.fontSize), { timeout: 3000 }).toBe("22pt");
  await panel.getByRole("button", { name: "Left", exact: true }).click();
  await expect.poll(() => heading.evaluate((e) => getComputedStyle(e).textAlign)).toBe("left");
  await expect(panel.getByText(/Heading font/).count()).resolves.toBeGreaterThan(0);
  expect(errs).toEqual([]);
}, 120_000);
