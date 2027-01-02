/**
 * Acceptance (Sydni, Dec 11): the editor in three tabs, checked on a Mini Planner (Planner + Journal book,
 * Franklin Compact, undated daily pages). Open it, change the palette with and without a saved look showing,
 * edit the cover and its artwork in one place, change the daily page's Day label look, and reach Export,
 * on a laptop and at iPhone width.
 */
import { openArea, openTab } from "./areas";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { resolveDocument } from "../../src/engines/document/resolve";
import { addDaily } from "../../src/engines/recipe/pageBuilder";
import { addVariantFromCurrent } from "../../src/persistence/projectStore";
import { withCovers } from "../../src/presets/bookRecipes";
import { createProject } from "../../src/presets/products/projectFactory";
import { findPalette, resolveColors } from "../../src/presets/themes/palettes";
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

const miniPlanner = (look = false): ProductProject => {
  const p = createProject("planner", {
    name: look ? "Mini Planner Look QA" : "Mini Planner QA",
    dimensions: { sizePresetId: "franklin-compact", orientation: "portrait" },
    production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true },
    calendar: { startDate: "2027-01-01", endDate: "2027-12-31", weekStart: 1, sixRowMonths: true, undated: { unit: "day", count: 3 } },
    recipe: { items: [], ordering: "chronological", structure: withCovers(addDaily([])) },
  } as never);
  return look ? addVariantFromCurrent(p, "Sage look", { ...findPalette(p.colors.paletteId).colors }) : p;
};

async function open(p: ProductProject, viewport = { width: 1440, height: 1000 }, phone = false): Promise<Page> {
  const page = await (await browser.newContext({ viewport, isMobile: phone, hasTouch: phone })).newPage();
  await page.goto(base);
  await page.evaluate((p) => {
    localStorage.setItem(`dove-product-studio:v1:project:${p.id}`, JSON.stringify(p));
    localStorage.setItem("dove-product-studio:v1:index", JSON.stringify([{ id: p.id, name: p.name, productType: p.productType, sizePresetId: p.dimensions.sizePresetId, updatedAt: p.updatedAt, variantCount: p.variants.length }]));
  }, p);
  await page.reload();
  await page.locator(".card", { hasText: p.name }).first().getByRole("button", { name: "Open", exact: true }).click();
  await page.waitForSelector(".ps-page--editor");
  return page;
}
const stored = (page: Page) =>
  page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("dove-product-studio:v1:project:"))!;
    return JSON.parse(localStorage.getItem(key)!);
  });
/** The page as drawn (its colors are written into the SVG). */
const drawn = (page: Page) => page.locator(".ps-page--editor").first().evaluate((e) => e.outerHTML);
async function goTo(page: Page, n: number) {
  await page.getByLabel("Page number", { exact: true }).fill(String(n));
  await page.getByLabel("Page number", { exact: true }).press("Enter");
}
const colorsSection = (page: Page) => page.locator("details.section", { has: page.locator(":scope > summary > .section__title", { hasText: /^Colors$/ }) });
async function pickPalette(page: Page, id: string) {
  const colors = colorsSection(page);
  await colors.getByRole("button", { name: /^All \(/ }).click();
  await colors.locator(`.palette-card[data-palette="${id}"]`).click();
}

describe("Editor tabs on a Mini Planner", () => {
  it("open, palette, cover with artwork, daily Day label, Export", async () => {
    const p = miniPlanner();
    const page = await open(p);
    // Five tabs, always there.
    expect(await page.locator(".editor-tab").allTextContents()).toEqual(["Pages", "Content", "Design", "Assets", "Check"]);
    // Save status is specific, and the page check says what it means.
    await expect.poll(() => page.getByTestId("save-status").textContent()).toMatch(/^(Saved on this device|Saving…)/);
    expect(await page.locator(".badge").first().getAttribute("title")).toMatch(/page you are viewing/);

    // Palette (no saved look): the Original design changes.
    await openArea(page, "style");
    expect(await page.getByTestId("saved-look-banner").count()).toBe(0);
    await expect(colorsSection(page).locator(".scope-tag").textContent()).resolves.toBe("All pages");
    await pickPalette(page, "jcs-emerald-gold");
    await expect.poll(async () => (await stored(page)).colors.paletteId, { timeout: 5000 }).toBe("jcs-emerald-gold");

    // Interior in one place (fonts, background, decorations); the cover on its own; your artwork under Assets.
    await openArea(page, "interior");
    const inside = await page.locator('section.area[data-area="interior"] details.section > summary > .section__title').allTextContents();
    expect(inside).toEqual(expect.arrayContaining(["Background", "Decorations"]));
    await openArea(page, "assets");
    await expect(page.locator('section.area[data-area="assets"] details.section > summary > .section__title').allTextContents()).resolves.toEqual(["Artwork: upload your own image"]);
    await openArea(page, "artwork");
    const area = page.locator('section.area[data-area="artwork"]');
    await area.getByTestId("cover-design").waitFor();
    await expect(area.locator("details.section > summary > .section__title").allTextContents()).resolves.toEqual(["Cover design"]);
    await expect(area.locator("details.section", { has: page.locator(":scope > summary > .section__title", { hasText: /^Cover design$/ }) }).locator(".scope-tag").textContent()).resolves.toBe("Cover only");
    const show = area.getByRole("button", { name: /^Show the cover in the preview$/ });
    if (await show.count()) await show.click();
    await area.getByTestId("cover-design").getByLabel("Cover title").fill("Mini Plan");
    await expect.poll(() => page.locator('.ps-page--editor [data-node="cover-title"]').first().textContent()).toMatch(/Mini Plan/i);
    // Page layout, on the cover, points to the same place.
    await openArea(page, "layout");
    await page.getByRole("button", { name: "Edit the cover" }).click();
    await page.locator('section.area[data-area="artwork"]').waitFor();

    // Daily page: Day label look "Same as Date" (Pages → Add to page).
    const i = resolveDocument(p).recipe.pages.findIndex((x) => x.layoutId === "planner-daily");
    await goTo(page, i + 1);
    await openArea(page, "add");
    const panel = page.getByTestId("daily-date-line");
    await expect(panel.locator(".scope-tag").textContent()).resolves.toBe("All daily pages");
    await panel.getByRole("button", { name: "Same as Date" }).click();
    const ed = page.locator(".ps-page--editor");
    await expect.poll(() => ed.locator('[data-node="dy-day"]').evaluate((e) => getComputedStyle(e).fontSize)).toBe(await ed.locator('[data-node="dy-header-title"]').evaluate((e) => getComputedStyle(e).fontSize));

    // Export, straight from here.
    await openTab(page, "check");
    await page.locator('section.area[data-area="print"]').waitFor();
    await page.getByRole("button", { name: "Print / Save PDF…" }).first().waitFor();
    await page.context().close();
  }, 90_000);

  it("with a saved look showing: the banner says so and a palette changes the look, not the Original design", async () => {
    const p = miniPlanner(true);
    const page = await open(p);
    const i = resolveDocument(p).recipe.pages.findIndex((x) => x.layoutId === "planner-daily");
    await goTo(page, i + 1);
    const before = await drawn(page);
    await openTab(page, "design");
    await expect(page.getByTestId("saved-look-banner").textContent()).resolves.toMatch(/Showing the saved look “Sage look”/);
    await openArea(page, "style");
    await expect(colorsSection(page).locator(".scope-tag").textContent()).resolves.toBe("This saved look");
    await page.getByTestId("palette-target").waitFor();
    await pickPalette(page, "jcs-emerald-gold");
    // The preview changes (it used to stay the same).
    await expect.poll(() => drawn(page), { timeout: 5000 }).not.toBe(before);
    await expect.poll(async () => (await stored(page)).variants[0].overrides.colors.primary.toLowerCase(), { timeout: 5000 }).toBe(resolveColors("jcs-emerald-gold").primary.toLowerCase());
    const s = await stored(page);
    expect(s.colors).toEqual(p.colors);
    expect(s.activeVariantId).toBe(p.activeVariantId);
    expect(s.variants).toHaveLength(1);
    expect(s.variants[0].overrides.colors.primary.toLowerCase()).toBe(resolveColors("jcs-emerald-gold").primary.toLowerCase());

    // "Original design": its palette changes and the preview switches to it; the look keeps its colors.
    await page.getByTestId("palette-target").getByRole("button", { name: "Original design" }).click();
    await pickPalette(page, "dove-signature" === p.colors.paletteId ? "jcs-rose-marble" : "dove-signature");
    await expect.poll(async () => (await stored(page)).activeVariantId, { timeout: 5000 }).toBeNull();
    expect((await stored(page)).variants[0].overrides.colors.primary.toLowerCase()).toBe(resolveColors("jcs-emerald-gold").primary.toLowerCase());
    expect(await page.getByTestId("saved-look-banner").count()).toBe(0);
    await page.context().close();
  }, 60_000);

  it("iPhone 390: the tab bar stays on screen, opens each tab, and nothing scrolls sideways", async () => {
    const page = await open(miniPlanner(), { width: 390, height: 844 }, true);
    const bar = page.locator(".editor-tabs");
    for (const tab of ["content", "design", "assets", "check", "pages"] as const) {
      await page.mouse.wheel(0, 2000);
      const box = (await bar.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(845);
      expect(box.y).toBeGreaterThan(844 - 120);
      await openTab(page, tab);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    const small = await page.locator(".editor-tab, .area-link").evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.textContent));
    expect(small).toEqual([]);
    for (const area of ["artwork", "interior", "style", "add", "setup"] as const) {
      await openArea(page, area);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), area).toBe(true);
    }
    // The last setting is never hidden under the bar.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastBottom = await page.locator(".panel").evaluate((el) => el.getBoundingClientRect().bottom);
    const barTop = (await bar.boundingBox())!.y;
    expect(lastBottom).toBeLessThanOrEqual(barTop + 1);
    await page.context().close();
  }, 60_000);
});
