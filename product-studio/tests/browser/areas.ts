/**
 * Editor areas, in the editor's five tabs (2027-01-02):
 *   Pages    Page list, This page, Writing space, What's on this page, Size and printing
 *   Content  Your content
 *   Design   Colors and looks, Interior (fonts, background, decorations), Cover
 *   Assets   Your artwork
 *   Check    Check and print, Advanced
 */
import type { Page } from "playwright-core";

export type Area = "pages" | "data" | "layout" | "writing" | "add" | "artwork" | "style" | "interior" | "assets" | "setup" | "print" | "advanced";
export type Tab = "pages" | "content" | "design" | "assets" | "check";
export const TAB_OF: Record<Area, Tab> = { pages: "pages", data: "content", layout: "pages", writing: "pages", add: "pages", setup: "pages", style: "design", interior: "design", artwork: "design", assets: "assets", print: "check", advanced: "check" };

/** Open one tab of the editor (Pages, Content, Design, Assets or Check). */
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
