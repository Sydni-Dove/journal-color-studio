/**
 * Sydni (Dec 18): "Fix the preparing in the product studio." On an iPhone the export could sit on "Preparing…":
 * Safari can block a print window that a tap did not open directly, and may never report that printing finished.
 * Once the pages are ready the button now reads "Print now", and a tap on it opens the print window directly.
 */
import { openTab } from "./areas";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { withCovers } from "../../src/presets/bookRecipes";
import { addDaily } from "../../src/engines/recipe/pageBuilder";
import { createProject } from "../../src/presets/products/projectFactory";

let server: PreviewServer | undefined, browser: Browser, base: string;
beforeAll(async () => {
  server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
  base = server.resolvedUrls!.local[0];
  browser = await chromium.launch({ executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined, ...(import.meta.env.HTTPS_PROXY ? { proxy: { server: String(import.meta.env.HTTPS_PROXY), bypass: "127.0.0.1,localhost" } } : {}) });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  if (server) await new Promise<void>((r) => server!.httpServer.close(() => r()));
});

describe("Export on a phone never stays on Preparing", () => {
  it("shows Print now once the pages are ready, prints on tap, and resets after printing", async () => {
    const p = createProject("planner", {
      name: "Print Now QA",
      dimensions: { sizePresetId: "franklin-compact", orientation: "portrait" },
      production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true },
      calendar: { startDate: "2027-01-01", endDate: "2027-12-31", weekStart: 1, sixRowMonths: true, undated: { unit: "day", count: 3 } },
      recipe: { items: [], ordering: "chronological", structure: withCovers(addDaily([])) },
    } as never);
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
    const fontUrl = /fonts\.googleapis\.com/;
    await page.route(fontUrl, r => r.abort());
    await page.goto(base);
    await page.evaluate((p) => {
      localStorage.setItem(`dove-product-studio:v1:project:${p.id}`, JSON.stringify(p));
      localStorage.setItem("dove-product-studio:v1:index", JSON.stringify([{ id: p.id, name: p.name, productType: p.productType, sizePresetId: p.dimensions.sizePresetId, updatedAt: p.updatedAt, variantCount: p.variants.length }]));
    }, p);
    await page.reload();
    await page.locator(".card", { hasText: p.name }).first().getByRole("button", { name: "Open", exact: true }).click();
    await page.waitForSelector(".ps-page--editor");
    // Like iPhone Safari: the print call opens nothing and "afterprint" never arrives.
    await page.evaluate(() => {
      (window as unknown as { printCalls: number }).printCalls = 0;
      window.print = () => { (window as unknown as { printCalls: number }).printCalls++; };
    });
    await openTab(page, "export");
    await page.getByRole("button", { name: "Print / Save PDF…" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Export" });
    const retry = dialog.getByRole("button", { name: "Retry loading fonts" });
    await retry.waitFor();
    expect(await dialog.locator("[data-download-pdf]").isDisabled()).toBe(true);
    await page.unroute(fontUrl);
    await retry.click();
    // Every label the button shows on the way (a long preparation counts its artwork).
    await page.evaluate(() => {
      const seen: string[] = ((window as unknown as { labels: string[] }).labels = []);
      new MutationObserver(() => document.querySelectorAll(".modal .btn--primary").forEach((b) => seen.push(b.textContent ?? ""))).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).click();
    const now = dialog.getByRole("button", { name: "Print now", exact: true });
    await now.waitFor({ timeout: 60_000 });
    expect(await dialog.getByRole("button", { name: "Preparing…" }).count()).toBe(0);
    const labels = [...new Set(await page.evaluate(() => (window as unknown as { labels: string[] }).labels))];
    for (const l of labels) expect(l).toMatch(/^(Print \/ Save PDF|Preparing…|Preparing artwork (\d+) of (\d+)…|Print now)$/);
    for (const m of labels.map((l) => l.match(/(\d+) of (\d+)/)).filter(Boolean)) expect(Number(m![1])).toBeLessThanOrEqual(Number(m![2]));
    expect(await dialog.locator("[data-print-ready]").textContent()).toMatch(/tap Print now/);
    expect(await page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBe(1);
    await now.click();
    expect(await page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBe(2);
    expect(await dialog.locator("[data-download-pdf]").isEnabled()).toBe(true);
    // When the browser does report the end of printing, the dialog is back to its start.
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).waitFor();
    expect(await page.locator("#print-root .ps-page--print").count()).toBe(0);
    // A second attempt never reports afterprint. Download must still produce a file.
    await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).click();
    await now.waitFor();
    const saved = page.waitForEvent("download", { timeout: 60000 });
    await dialog.locator("[data-download-pdf]").click();
    const file = await saved;
    expect(await file.failure()).toBeNull();
    expect(file.suggestedFilename()).toMatch(/\.pdf$/i);
    await dialog.locator("[data-save-pdf]").waitFor();
    await page.context().close();
  }, 120_000);
});
