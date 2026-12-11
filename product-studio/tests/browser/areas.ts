/**
 * Editor areas, in the editor's three tabs (always visible, any order):
 *   Pages   Page list, Your content, Page layout, Writing space, Add to page, Size, binding and printer
 *   Design  Colors and fonts, Cover and artwork
 *   Export  Check and print, Advanced
 */
import type { Page } from "playwright-core";

export type Area = "pages" | "data" | "layout" | "writing" | "add" | "artwork" | "style" | "setup" | "print" | "advanced";
export type Tab = "pages" | "design" | "export";
export const TAB_OF: Record<Area, Tab> = { pages: "pages", data: "pages", layout: "pages", writing: "pages", add: "pages", setup: "pages", style: "design", artwork: "design", print: "export", advanced: "export" };

/** Open one tab of the editor (Pages, Design or Export). */
export async function openTab(page: Page, tab: Tab): Promise<void> {
  await page.locator(`.editor-tab[data-tab="${tab}"]`).click();
  await page.locator(`.editor-tabpanel[data-tab="${tab}"]`).waitFor();
}

/** Open one area of the editor's settings (its tab, then the area from the tab's list). */
export async function openArea(page: Page, area: Area): Promise<void> {
  const open = page.locator(`section.area[data-area="${area}"]`);
  if (await open.count()) return;
  const tab = TAB_OF[area];
  if (!(await page.locator(`.editor-tabpanel[data-tab="${tab}"]`).count())) await openTab(page, tab);
  if (await open.count()) return;
  const back = page.locator("section.area .area__back");
  if (await back.count()) await back.click();
  if (await open.count()) return;
  const link = page.locator(`.area-link[data-area="${area}"]`);
  await link.waitFor();
  await link.click();
  await open.waitFor();
}

/** A settings section (details.section) by its title, opened. The title is matched without the scope label. */
export async function openSection(page: Page, title: RegExp) {
  const s = page.locator("details.section", { has: page.locator(":scope > summary > .section__title", { hasText: title }) }).first();
  if ((await s.getAttribute("open")) === null) await s.locator(":scope > summary").click();
  return s;
}

/** Pages → Order & repeats: the detailed page order, opened. */
export async function openOrder(page: Page) {
  await openArea(page, "pages");
  return openSection(page, /^Order & repeats/);
}

/** Advanced → Book outline: the generated pages as text rows, opened. */
export async function openOutline(page: Page) {
  await openArea(page, "advanced");
  return openSection(page, /^Book outline/);
}
