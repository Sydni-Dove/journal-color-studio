/**
 * REMEMBER refinement, in a real browser, with FICTIONAL content and painted sample pictures only:
 *   - the template gallery renders every style with the sample memorials; pictures keep their proportions (cropped to
 *     fill, never stretched); screenshots of each style;
 *   - a memorial designed in REMEMBER (style, pull quote, a moved title), put in a book with a dedication page;
 *   - an editor change saved to the book's project survives adding another memorial and reopening the book (the
 *     page is marked Customized), and "Reset this page to template" puts it back only when asked;
 *   - Encourage Yourself and My Year With God open and work.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { mkdirSync } from "node:fs";

let server: PreviewServer | undefined, browser: Browser;
const SHOTS = process.env.SHOT_DIR;
beforeAll(async () => {
  server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
  browser = await chromium.launch({ executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined });
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  if (server) await new Promise<void>((r) => server!.httpServer.close(() => r()));
});
const shot = async (page: Page, name: string, el?: string) => {
  if (!SHOTS) return;
  await page.addStyleTag({ content: ".topbar { position: static !important; }" });
  if (el) await page.locator(el).first().screenshot({ path: `${SHOTS}/${name}.png` });
  else await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

async function png(page: Page, w: number, h: number, name: string, fill: string) {
  const b64 = await page.evaluate(async ({ w, h, fill }) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, fill); g.addColorStop(1, "#f4ece1");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(255,255,255,0.8)"; x.beginPath(); x.arc(w * 0.5, h * 0.45, Math.min(w, h) * 0.2, 0, Math.PI * 2); x.fill();
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/png"));
    let s = ""; for (const v of new Uint8Array(await blob.arrayBuffer())) s += String.fromCharCode(v);
    return btoa(s);
  }, { w, h, fill });
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

const PREFIX = "dove-product-studio:v1";

describe("REMEMBER refinement", () => {
  it("template gallery: every style renders the fictional samples, pictures in proportion", async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, async (route) => route.fulfill({ response: await route.fetch() }).catch(() => route.abort()));
    await ctx.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(server!.resolvedUrls!.local[0]);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('[data-create="remember"]').click();
    await page.getByTestId("open-gallery").click();
    await expect.poll(() => page.locator("[data-sample]").count(), { timeout: 30_000 }).toBe(8);
    const styles = await page.getByTestId("gallery-style").locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    expect(styles.length).toBe(10);
    for (const s of styles) {
      await page.getByTestId("gallery-style").selectOption(s);
      // Every picture placed in a page is drawn (loaded) and scaled to cover its slot, never stretched.
      await expect.poll(() => page.locator("[data-sample] image").count(), { timeout: 20_000 }).toBeGreaterThan(8);
      // The drawn size has the picture's own proportions (it is clipped to its frame, never stretched).
      const off = await page.locator("[data-sample] image").evaluateAll(async (ims) => {
        const bad: string[] = [];
        for (const i of ims) {
          const href = i.getAttribute("href") ?? "";
          const img = new Image();
          img.src = href;
          await img.decode().catch(() => {});
          const w = Number(i.getAttribute("width")), h = Number(i.getAttribute("height"));
          if (!img.naturalWidth || !w || !h) continue;
          const r = w / h, n = img.naturalWidth / img.naturalHeight;
          if (Math.abs(r - n) / n > 0.02) bad.push(`${r.toFixed(3)} vs ${n.toFixed(3)}`);
        }
        return bad;
      });
      expect(off, s).toEqual([]);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      await shot(page, `gallery-${s}`, '[data-testid="gallery-pages"]');
    }
    expect(errors).toEqual([]);
    await ctx.close();
  }, 240_000);

  it("designs persist: REMEMBER design, editor changes kept through rebuilds, explicit reset", async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, async (route) => route.fulfill({ response: await route.fetch() }).catch(() => route.abort()));
    await ctx.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("dialog", (d) => void d.accept());
    await page.goto(server!.resolvedUrls!.local[0]);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('[data-create="remember"]').click();

    // A memorial: fictional words, one picture.
    await page.getByTestId("create-memorial").click();
    await page.getByTestId("entry-title").fill("The Door Opened");
    await page.getByTestId("capture-text").fill("We had been praying about the apartment for four months. Every application came back the same way.\n\nThen a neighbor mentioned that her landlord was looking for quiet tenants. We signed the lease on the same day our old one ended.\n\nI learned that He is never late, even when He is not early.");
    await page.getByTestId("add-words").click();
    await page.locator('.steps__dot[data-step="4"]').click();
    await page.getByTestId("media-upload").setInputFiles([await png(page, 1600, 1040, "sunrise.png", "#d98f6a")]);
    await expect.poll(() => page.locator("[data-media]").count(), { timeout: 10_000 }).toBe(1);
    await page.getByLabel("Caption 1").fill("The first morning");

    // Customize: style, variation, pull quote, a moved title (page designer).
    await page.locator('.steps__dot[data-step="6"]').click();
    await page.getByTestId("design-panel").getByTestId("style-picker").selectOption("luxury-editorial");
    await page.getByTestId("pull-quote").fill("He is never late, even when He is not early.");
    await page.getByTestId("page-designer").locator("summary").click();
    await page.getByTestId("designer-element").selectOption("title");
    await page.getByTestId("nudge-right").click();
    await page.getByTestId("nudge-right").click();
    await expect.poll(() => page.getByTestId("page-designer").locator("summary").textContent()).toContain("1 change");
    await shot(page, "customize-step");
    // Saved with the memorial (reload: still there).
    await page.reload();
    await page.locator('[data-create="remember"]').click();
    await page.locator("[data-entry] button").first().click();
    await page.locator('.steps__dot[data-step="6"]').click();
    expect(await page.getByTestId("pull-quote").inputValue()).toContain("never late");
    await expect.poll(() => page.getByTestId("page-designer").locator("summary").textContent()).toContain("1 change");

    // A book with it and a dedication page.
    await page.locator('.steps__dot[data-step="7"]').click();
    await page.getByLabel("New book title").fill("Fictional Book of Remembrance");
    await page.getByTestId("new-book-with").click();
    await page.getByRole("button", { name: "Open book" }).first().click();
    await page.getByTestId("add-page").selectOption("dedication");
    await page.getByLabel("Page words").fill("For everyone who is still waiting.");
    await expect.poll(() => page.getByTestId("book-items").locator("li").count()).toBe(3);

    // Open it in the editor (the project is made), back, then "the editor saved a change": new heading font, new wording.
    await page.getByTestId("book-editor").click();
    await page.waitForSelector(".ps-page--editor");
    await page.getByRole("button", { name: "‹ Back to REMEMBER" }).click();
    await page.getByTestId("remember-home").waitFor();
    const projectId = await page.evaluate((P) => {
      const idx: string[] = JSON.parse(localStorage.getItem(`${P}:remember:book-index`) ?? "[]");
      return JSON.parse(localStorage.getItem(`${P}:remember:book:${idx[0]}`)!).projectId as string;
    }, PREFIX);
    expect(projectId).toBeTruthy();
    await page.evaluate(({ P, id }) => {
      const key = `${P}:project:${id}`;
      const p = JSON.parse(localStorage.getItem(key)!);
      p.typography.fonts.headings = "Abril Fatface";
      const step = p.recipe.structure.find((n: { layoutId?: string }) => n.layoutId === "memorial-page");
      step.promptSet.blocks = step.promptSet.blocks.map((b: { id: string; label: string }) => (b.id === "title" ? { ...b, label: "The Door Opened — Edited in the Editor" } : b));
      p.updatedAt = new Date().toISOString();
      localStorage.setItem(key, JSON.stringify(p));
    }, { P: PREFIX, id: projectId });

    // A second memorial joins the book: the first page stays customized.
    await page.getByTestId("quick-capture").click();
    await page.getByTestId("entry-title").fill("Our First Gathering");
    await page.getByTestId("capture-text").fill("We set out twelve chairs and prayed that someone would sit in them. Fourteen people came.");
    await page.getByTestId("add-words").click();
    await page.getByTestId("quick-save").click();
    await page.getByTestId("remember-home").waitFor();
    await page.locator("[data-book] .remember-book__cover").first().click();
    await page.getByTestId("add-to-book").selectOption({ label: "Our First Gathering" });
    await expect.poll(() => page.getByTestId("book-items").locator("li[data-kind=entry]").count()).toBe(2);
    await expect.poll(() => page.getByTestId("customized-badge").count()).toBe(1);
    await expect.poll(() => page.getByTestId("book-pages").textContent()).toContain("Edited in the Editor");
    await page.evaluate(() => document.fonts.ready);
    await shot(page, "book-builder");

    // Reopen in the editor: both the editor's changes and the new memorial are there.
    await page.getByTestId("book-editor").click();
    await page.waitForSelector(".ps-page--editor");
    const reopened = await page.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(`${P}:project:${id}`)!), { P: PREFIX, id: projectId });
    expect(reopened.typography.fonts.headings).toBe("Abril Fatface");
    const steps = reopened.recipe.structure.filter((n: { layoutId?: string }) => n.layoutId === "memorial-page");
    expect(steps.length).toBe(2);
    expect(JSON.stringify(steps[0].promptSet.blocks)).toContain("Edited in the Editor");
    expect(JSON.stringify(reopened.recipe.structure)).toContain("For everyone who is still waiting.");
    await page.getByRole("button", { name: "‹ Back to REMEMBER" }).click();

    // Reset this page to template: only when asked.
    await page.locator("[data-book] .remember-book__cover").first().click();
    await page.getByTestId("reset-page").click();
    await expect.poll(() => page.getByTestId("customized-badge").count()).toBe(0);
    await expect.poll(() => page.getByTestId("book-pages").textContent()).not.toContain("Edited in the Editor");
    const after = await page.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(`${P}:project:${id}`)!), { P: PREFIX, id: projectId });
    expect(after.typography.fonts.headings).toBe("Abril Fatface"); // the book's font change is not part of a page reset

    // Encourage Yourself and My Year With God.
    await page.getByRole("button", { name: "‹ REMEMBER" }).click();
    await page.getByTestId("open-encourage").click();
    await page.getByTestId("encourage-text").fill("waiting for an apartment");
    await expect.poll(() => page.getByTestId("encourage-results").locator("li").count()).toBeGreaterThan(0);
    await shot(page, "encourage-yourself");
    await page.getByRole("button", { name: "‹ REMEMBER" }).click();
    await page.getByTestId("open-year").click();
    await page.getByTestId("year-view").waitFor();
    await shot(page, "year-with-god");
    expect(errors).toEqual([]);
    await ctx.close();
  }, 240_000);
});
