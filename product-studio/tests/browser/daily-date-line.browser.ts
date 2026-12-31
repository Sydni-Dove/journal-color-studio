/**
 * Undated books in the real editor (Sydni, Dec 31: "Build it on a preview"): Pages → Writing space → "Date write-in
 * lines", one setting for Month, Week of, Date and Day on every undated page. Solid by default; dotted, dashed,
 * no line, or the old typed underscores. Reached from the Dated/Undated switch in Page list too.
 */
import { openArea } from "./areas";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { mkdir } from "node:fs/promises";
import { resolveDocument } from "../../src/engines/document/resolve";
import { addDaily, addMonthly, addWeekly } from "../../src/engines/recipe/pageBuilder";
import { createProject } from "../../src/presets/products/projectFactory";
import type { ProductProject } from "../../src/types/project";

let server: PreviewServer | undefined, browser: Browser, base: string;
const artifacts = process.env.QA_ARTIFACT_DIR;
beforeAll(async () => {
  server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
  base = server.resolvedUrls!.local[0];
  browser = await chromium.launch({ executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined, args: ["--no-proxy-server"] });
  if (artifacts) await mkdir(artifacts, { recursive: true });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  if (server) await new Promise<void>((r) => server!.httpServer.close(() => r()));
});

const project = () =>
  createProject("planner", {
    name: "Mini Undated QA",
    dimensions: { sizePresetId: "franklin-compact", orientation: "portrait" },
    production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true },
    calendar: { startDate: "2027-01-01", endDate: "2027-12-31", weekStart: 1, sixRowMonths: true, undated: { unit: "day", count: 3 } },
    recipe: { items: [], ordering: "chronological", structure: addDaily([]) },
  } as never);
const fullBook = () =>
  createProject("planner", {
    name: "Undated Book QA",
    dimensions: { sizePresetId: "5.5x8.5", orientation: "portrait" },
    production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true },
    calendar: { startDate: "2027-01-01", endDate: "2027-12-31", weekStart: 1, sixRowMonths: true, undated: { unit: "month", count: 1 } },
    recipe: { items: [], ordering: "chronological", structure: addDaily(addWeekly(addMonthly([]))) },
  } as never);

async function open(p: ProductProject): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: artifacts ? 2 : 1 })).newPage();
  await page.goto(base);
  await page.evaluate((p) => {
    localStorage.setItem(`dove-product-studio:v1:project:${p.id}`, JSON.stringify(p));
    localStorage.setItem("dove-product-studio:v1:index", JSON.stringify([{ id: p.id, name: p.name, productType: p.productType, sizePresetId: p.dimensions.sizePresetId, updatedAt: p.updatedAt, variantCount: 0 }]));
  }, p);
  await page.reload();
  await page.locator(".card", { hasText: p.name }).first().getByRole("button", { name: "Open", exact: true }).click();
  await page.waitForSelector(".ps-page--editor");
  return page;
}
const shot = async (page: Page, name: string) => {
  if (artifacts) await page.locator(".ps-page--editor").screenshot({ path: `${artifacts}/${name}.png` });
};

const goTo = async (page: Page, n: number) => {
  await page.getByLabel("Page number", { exact: true }).fill(String(n));
  await page.getByLabel("Page number", { exact: true }).press("Enter");
};

describe("Date write-in lines", () => {
  it("one setting for the whole book: Month, Week of, Date and Day follow it; solid by default; reached from Page list", async () => {
    const p = fullBook();
    const pages = resolveDocument(p).recipe.pages;
    const at = (id: string, part?: number) => pages.findIndex((x) => x.layoutId === id && (part === undefined || x.spreadPart === part)) + 1;
    const page = await open(p);
    const ed = page.locator(".ps-page--editor");
    const views: [string, number, string][] = [["undated-monthly", at("planner-monthly"), "month-header-line"], ["undated-weekly", at("planner-weekly-spread", 0), "wk0-header-line"], ["undated-daily", at("planner-daily"), "dy-header-line"]];
    for (const [name, n, line] of views) {
      await goTo(page, n);
      await expect.poll(() => ed.locator(`path[data-node="${line}"]`).count()).toBe(1);
      expect(await ed.locator(`path[data-node="${line}"]`).getAttribute("data-dash")).toBeNull();
      expect(await ed.locator('[data-node$="-header-title"]').first().textContent()).not.toMatch(/_/);
      await page.waitForTimeout(800);
      await shot(page, `${name}-solid`);
    }

    // The link beside Dated / Undated opens the setting.
    await openArea(page, "pages");
    await page.getByTestId("open-date-write-in").click();
    await page.locator('section.area[data-area="writing"]').waitFor();
    const panel = page.getByTestId("daily-date-line");
    await expect(panel.locator(".scope-tag").textContent()).resolves.toBe("Whole book");
    expect(await panel.getByLabel("Line style").locator("option").allTextContents()).toEqual(["Solid line", "Dotted line", "Dashed line", "No line", "Typed underscores ____ (old look)"]);
    expect(await panel.getByLabel("Line style").inputValue()).toBe("solid");

    // Dotted on the daily page moves the monthly and weekly too.
    await panel.getByLabel("Line style").selectOption("dotted");
    for (const [, n, line] of views) {
      await goTo(page, n);
      await expect.poll(() => ed.locator(`path[data-node="${line}"]`).getAttribute("data-dash")).toBe("dotted");
    }
    await panel.getByLabel("Line style").selectOption("typed");
    await goTo(page, views[0][1]);
    await expect.poll(() => ed.locator('[data-node="month-header-title"]').textContent()).toMatch(/^Month _+$/);
    await page.context().close();
  }, 120_000);
});

describe("Daily page write-in lines", () => {
  it("daily page: solid by default; dotted, solid and no lines; labels renamed", async () => {
    const p = project();
    const i = resolveDocument(p).recipe.pages.findIndex((x) => x.layoutId === "planner-daily");
    const page = await open(p);
    await page.getByLabel("Page number", { exact: true }).fill(String(i + 1));
    await page.getByLabel("Page number", { exact: true }).press("Enter");
    const ed = page.locator(".ps-page--editor");
    await expect.poll(() => ed.locator('[data-node="dy-day"]').textContent()).toBe("Day");
    await expect.poll(() => ed.locator('path[data-node="dy-day-line"]').count()).toBe(1);
    await shot(page, "date-line-default");

    await openArea(page, "writing");
    const panel = page.getByTestId("daily-date-line");
    await panel.getByLabel("Line style").selectOption("dotted");
    await expect.poll(() => ed.locator('path[data-node="dy-header-line"]').getAttribute("data-dash")).toBe("dotted");
    await expect.poll(() => ed.locator('path[data-node="dy-day-line"]').getAttribute("data-dash")).toBe("dotted");
    expect(await ed.locator('[data-node="dy-day"]').textContent()).toBe("Day");
    await shot(page, "date-line-dotted");

    await panel.getByLabel("Line style").selectOption("solid");
    await expect.poll(() => ed.locator('path[data-node="dy-day-line"]').count()).toBe(1);
    expect(await ed.locator('path[data-node="dy-day-line"]').getAttribute("data-dash")).toBeNull();
    await panel.getByLabel("Day label", { exact: true }).fill("Weekday");
    await expect.poll(() => ed.locator('[data-node="dy-day"]').textContent()).toBe("Weekday");
    await shot(page, "date-line-solid");

    await panel.getByRole("button", { name: "Same as Date" }).click();
    await expect.poll(() => ed.locator('[data-node="dy-day"]').evaluate((e) => getComputedStyle(e).fontSize)).toBe(await ed.locator('[data-node="dy-header-title"]').evaluate((e) => getComputedStyle(e).fontSize));
    await shot(page, "date-line-same-as-date");

    await panel.getByLabel("Line style").selectOption("none");
    await expect.poll(() => ed.locator('path[data-node$="-line"][data-node^="dy-"]').count()).toBe(0);
    expect(await ed.locator('[data-node="dy-header-title"]').textContent()).toBe("Date");
    await shot(page, "date-line-none");
  }, 90_000);
});
