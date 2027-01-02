/** The Feeler Journal studio in a real browser: opens from home, switches sizes and entries, prints. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { fileURLToPath } from "node:url";

/** The public stand-in pack (placeholder words, 1 px images); the real pack is Sydni's and isn't in this repository. */
const PACK = fileURLToPath(new URL("../fixtures/feelerPlaceholderPack.json", import.meta.url));

/**
 * Every shaded box, writing line, dot grid and table on every printed page, checked against the page's margin
 * box (binding 0.75, outer 0.5, top and bottom 0.55 in, mirrored). Returns the ones that cross it.
 */
const outsideMargins = () => {
  const out: string[] = [];
  // The preview draws each page at its real size in inches, scaled: measured in its own inches.
  for (const pg of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="feeler-spreads"] .fj-page'))) {
    if (pg.dataset.kind === "cover") continue;
    const r = pg.getBoundingClientRect();
    const ppi = r.width / parseFloat(pg.style.width);
    const right = pg.dataset.side === "right";
    const box = { l: r.left + (right ? 0.75 : 0.5) * ppi, r: r.right - (right ? 0.5 : 0.75) * ppi, t: r.top + 0.55 * ppi, b: r.bottom - 0.55 * ppi };
    for (const el of Array.from(pg.querySelectorAll<HTMLElement>(".fj-field-box, .fj-lines, .fj-dots, .fj-table, .fj-fill__line, .fj-hand"))) {
      const e = el.getBoundingClientRect();
      if (e.width === 0 && e.height === 0) continue;
      const tol = 0.5;
      if (e.left < box.l - tol || e.right > box.r + tol || e.top < box.t - tol || e.bottom > box.b + tol)
        out.push(`page ${pg.dataset.pdf} (${pg.dataset.kind}, ${pg.dataset.side}) ${el.className}: ${[e.left - box.l, box.r - e.right, e.top - box.t, box.b - e.bottom].map((x) => (x / ppi).toFixed(3)).join(" / ")} in`);
    }
  }
  return out;
};

let server: PreviewServer;
let browser: Browser;
beforeAll(async () => {
  server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
  browser = await chromium.launch({ executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined });
});
afterAll(async () => {
  await browser?.close();
  await new Promise<void>((r) => server?.httpServer.close(() => r()));
});

describe("The Feeler Journal", () => {
  it("shows every page as spreads at the chosen sizes, with entries as a setting, and prints only its pages", async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
    await ctx.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls!.local[0]);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByTestId("new-product").click(); await page.locator('[data-create="feeler-journal"]').click();
    await page.getByTestId("feeler-studio").waitFor();
    // No pack on this device yet: the studio asks for it, refuses a wrong file, then keeps the pack.
    await page.getByTestId("feeler-pack-picker").waitFor();
    await page.getByTestId("feeler-pack-input").setInputFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from("{}") });
    await expect.poll(() => page.getByRole("alert").textContent()).toContain("isn't a Feeler Journal pack");
    await page.getByTestId("feeler-pack-input").setInputFiles(PACK);
    // The studio opens on Plum and orange (Dec 5), with its own corners.
    await expect.poll(() => page.getByTestId("feeler-colors").inputValue()).toBe("orange");
    expect(await page.getByTestId("feeler-corners").inputValue()).toBe("orange");
    await expect.poll(() => page.getByTestId("feeler-summary").textContent()).toContain("48 pages");
    expect(await page.getByTestId("feeler-summary").textContent()).toContain("29 writing lines on a full page, 5.60 in");
    // Interior pages are 8 × 10 in at 96 px per inch; the cover 8.5 × 11.
    const size = (sel: string) => page.locator(sel).first().evaluate((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]);
    expect(await page.locator('.fj-page[data-kind="entry"]').first().evaluate((el) => (el as HTMLElement).style.width)).toBe("8in");
    expect(await page.locator('.fj-page[data-kind="cover"]').first().evaluate((el) => (el as HTMLElement).style.height)).toBe("11in");
    expect((await size('[data-testid="fj-prompt-col"]'))[0]).toBeGreaterThan(0);
    // Sizes and entries switch without redesigning pages.
    await page.getByTestId("feeler-interior-size").selectOption("8.5x11");
    await expect.poll(() => page.getByTestId("feeler-summary").textContent()).toContain("33 writing lines on a full page, 6.10 in");
    await page.getByTestId("feeler-entries").selectOption("10");
    await expect.poll(() => page.getByTestId("feeler-summary").textContent()).toContain("138 pages");
    await expect.poll(() => page.locator('.fj-page[data-kind="entry"][data-side="left"]').count()).toBeGreaterThanOrEqual(10);
    // Settings and the pack are remembered.
    await page.reload();
    await page.getByTestId("new-product").click(); await page.locator('[data-create="feeler-journal"]').click();
    await expect.poll(() => page.getByTestId("feeler-entries").inputValue()).toBe("10");
    expect(await page.getByTestId("feeler-pack-picker").count()).toBe(1); // the "Replace the pack" button only
    expect(await page.getByTestId("feeler-summary").count()).toBe(1);
    await page.getByTestId("feeler-entries").selectOption("1");
    // Print: only the journal's interior pages, at the interior size.
    await page.evaluate(() => { (window as unknown as { printed: number }).printed = 0; window.print = () => { (window as unknown as { printed: number }).printed++; }; });
    await page.getByTestId("feeler-print-interior").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
    expect(await page.locator(".fj-print-root .fj-page").count()).toBe(47);
    expect(await page.evaluate(() => Array.from(document.querySelectorAll("style")).some((s) => s.textContent?.includes("@page { size: 8.5in 11in")))).toBe(true);
    // Deep plum (Dec 4): deep plum titles and ribbons, the lavender wash in shaded boxes.
    await page.getByTestId("feeler-colors").selectOption("plum");
    await page.getByTestId("feeler-corners").selectOption("plum");
    expect(await page.locator('[data-testid="feeler-spreads"] .fj-title__text').first().evaluate((el) => getComputedStyle(el).color)).toBe("rgb(46, 19, 53)");
    expect(await page.locator('[data-testid="feeler-spreads"] .fj-ribbon__body').first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(46, 19, 53)");
    expect(await page.locator('[data-testid="feeler-spreads"] .fj-field-box').first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(225, 221, 226)");
    // The original colors and corner art are still there: wine titles, ribbon-wine ribbons, blush boxes, the wine corners.
    const spreads = '[data-testid="feeler-spreads"]';
    const plumCorner = await page.locator(`${spreads} .fj-corner`).first().getAttribute("src");
    await page.getByTestId("feeler-colors").selectOption("original");
    await expect.poll(() => page.locator(`${spreads} .fj-title__text`).first().evaluate((el) => getComputedStyle(el).color)).toBe("rgb(109, 18, 38)");
    expect(await page.locator(`${spreads} .fj-ribbon__body`).first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(112, 30, 50)");
    expect(await page.locator(`${spreads} .fj-field-box`).first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(246, 230, 229)");
    expect(await page.locator(`${spreads} .fj-corner`).first().getAttribute("src")).toBe(plumCorner); // colors and corners are separate choices
    await page.getByTestId("feeler-corners").selectOption("original");
    await expect.poll(() => page.locator(`${spreads} .fj-corner`).first().getAttribute("src")).not.toBe(plumCorner);
    await page.reload();
    await page.getByTestId("new-product").click(); await page.locator('[data-create="feeler-journal"]').click();
    await expect.poll(() => page.getByTestId("feeler-colors").inputValue()).toBe("original");
    expect(await page.getByTestId("feeler-corners").inputValue()).toBe("original");
    // Plum and orange (Dec 5): deep plum titles, ribbon plum, orange rules, lavender boxes, plum lines at 55% and
    // 0.65 pt, and its own violet and orange corners.
    await page.getByTestId("feeler-colors").selectOption("orange");
    await expect.poll(() => page.locator(`${spreads} .fj-title__text`).first().evaluate((el) => getComputedStyle(el).color)).toBe("rgb(74, 24, 58)");
    expect(await page.locator(`${spreads} .fj-ribbon__body`).first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(94, 37, 84)");
    expect(await page.locator(`${spreads} .fj-title__rule`).first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(224, 123, 57)");
    expect(await page.locator(`${spreads} .fj-field-box`).first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(225, 221, 226)");
    expect(await page.locator(`${spreads} .fj-lines`).first().evaluate((el) => [getComputedStyle(el).getPropertyValue("--line").trim(), getComputedStyle(el).getPropertyValue("--lw").trim()])).toEqual([expect.stringMatching(/^rgba\(94, 37, 84, 0?\.55\)$/), expect.stringMatching(/^0?\.65pt$/)]);
    const wineCorner = await page.locator(`${spreads} .fj-corner`).first().getAttribute("src");
    await page.getByTestId("feeler-corners").selectOption("orange");
    await expect.poll(() => page.locator(`${spreads} .fj-corner`).first().getAttribute("src")).not.toBe(wineCorner);
    expect(await page.locator(`${spreads} .fj-corner`).first().getAttribute("src")).not.toBe(plumCorner);
    // "How it came": two rows of four.
    expect(await page.locator(`${spreads} [data-testid="fj-how-it-came"]`).first().evaluate((el) => Array.from(el.children).map((r) => r.children.length))).toEqual([4, 4]);
    await page.getByTestId("feeler-colors").selectOption("plum");
    await page.getByTestId("feeler-corners").selectOption("plum");
    // Every shaded box and writing line stays inside the margins, at every size (the Record page's top box included).
    for (const size of ["7x10", "8x10", "8.5x11"]) {
      await page.getByTestId("feeler-interior-size").selectOption(size);
      await expect.poll(() => page.locator('[data-testid="feeler-spreads"] .fj-page[data-kind="entry"]').first().evaluate((el) => (el as HTMLElement).style.width)).toBe(`${size.split("x")[0]}in`);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.locator('[data-testid="feeler-spreads"] [data-testid="fj-record-fields"]').count()).toBeGreaterThan(0);
      expect(await page.evaluate(outsideMargins), size).toEqual([]);
    }
    expect(errors).toEqual([]);
    await ctx.close();
  }, 180_000);
});
