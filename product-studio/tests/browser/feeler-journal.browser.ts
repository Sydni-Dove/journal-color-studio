/** The Feeler Journal studio in a real browser: opens from home, switches sizes and entries, prints. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright-core";
import { preview, type PreviewServer } from "vite";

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
    await page.locator('[data-create="feeler-journal"]').click();
    await page.getByTestId("feeler-studio").waitFor();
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
    // Settings are remembered.
    await page.reload();
    await page.locator('[data-create="feeler-journal"]').click();
    await expect.poll(() => page.getByTestId("feeler-entries").inputValue()).toBe("10");
    await page.getByTestId("feeler-entries").selectOption("1");
    // Print: only the journal's interior pages, at the interior size.
    await page.evaluate(() => { (window as unknown as { printed: number }).printed = 0; window.print = () => { (window as unknown as { printed: number }).printed++; }; });
    await page.getByTestId("feeler-print-interior").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
    expect(await page.locator(".fj-print-root .fj-page").count()).toBe(47);
    expect(await page.evaluate(() => Array.from(document.querySelectorAll("style")).some((s) => s.textContent?.includes("@page { size: 8.5in 11in")))).toBe(true);
    expect(errors).toEqual([]);
    await ctx.close();
  }, 120_000);
});
