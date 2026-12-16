/**
 * REMEMBER Phase 1, as a person uses it (placeholder words and pictures, never Sydni's own content):
 * Home → REMEMBER → Create a Memorial → capture (typed words, a document, a microphone recording kept with its
 * transcript added later) → organize (my words read; a pasted ChatGPT answer marked as suggestions) → a lightly
 * edited version with the original kept → categories → pictures → a layout chosen from real previews → saved →
 * a book made with it → a second memorial added and the pages reordered → closed and reopened → the book exported
 * through the existing Print / Save PDF at the book's size.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";

let server: PreviewServer | undefined, browser: Browser;
const SHOTS = process.env.SHOT_DIR;
beforeAll(async () => {
  server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
  browser = await chromium.launch({
    executablePath: (import.meta.env.CHROMIUM_PATH as string | undefined) || undefined,
    // A fake microphone, so the recording workflow runs for real.
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  });
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  if (server) await new Promise<void>((r) => server!.httpServer.close(() => r()));
});

async function context(): Promise<BrowserContext> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, permissions: ["clipboard-read", "clipboard-write", "microphone"] });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, async (route) => route.fulfill({ response: await route.fetch() }).catch(() => route.abort()));
  await ctx.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  return ctx;
}
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };

async function png(page: Page, w: number, h: number, name: string, fill: string) {
  const b64 = await page.evaluate(async ({ w, h, fill }) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d")!;
    x.fillStyle = fill; x.fillRect(0, 0, w, h);
    x.fillStyle = "#fff"; x.font = `${Math.round(h / 8)}px sans-serif`; x.fillText("PLACEHOLDER", w * 0.1, h * 0.55);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/png"));
    let s = ""; for (const v of new Uint8Array(await blob.arrayBuffer())) s += String.fromCharCode(v);
    return btoa(s);
  }, { w, h, fill });
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

const STORY = Array.from({ length: 30 }, (_, i) => `On September ${(i % 28) + 1}, 2024 I obeyed and God provided for the business. Placeholder sentence ${i + 1}.`).join(" ");

describe("REMEMBER: from a captured story to an exported book", () => {
  it("captures, organizes, designs, saves, builds a book, reopens and exports", async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(server!.resolvedUrls!.local[0]);
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    // Home → REMEMBER dashboard → Create a Memorial.
    await page.locator('[data-create="remember"]').click();
    await page.getByTestId("remember-home").waitFor();
    await shot(page, "r1-dashboard");
    await page.getByTestId("create-memorial").click();

    // 1. Capture: typed words, a document, a recording (kept; transcript added afterwards).
    await page.getByTestId("entry-title").fill("Registered My Business");
    await page.getByTestId("capture-text").fill(STORY);
    await page.getByTestId("add-words").click();
    await page.getByTestId("capture-doc").setInputFiles({ name: "journal.txt", mimeType: "text/plain", buffer: Buffer.from("Journal entry: the certificate came in the mail. 1 Samuel 7:12") });
    await expect.poll(() => page.locator('[data-source="document"]').count()).toBe(1);
    await page.getByRole("button", { name: "● Record" }).click();
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "■ Stop and keep the recording" }).click();
    await expect.poll(() => page.locator('[data-source="recording"]').count(), { timeout: 10_000 }).toBe(1);
    // The original recording is kept (playable); its transcript is added afterwards.
    await expect.poll(() => page.locator('[data-source="recording"] audio').count()).toBe(1);
    const transcript = page.locator('[data-source="recording"]').getByLabel("Transcript");
    if (await transcript.count()) {
      await transcript.fill("Transcript placeholder: I said yes.");
      await page.locator('[data-source="recording"]').getByRole("button", { name: "Add transcript" }).click();
    }
    await expect.poll(() => page.locator('[data-source="recording"] .remember-original').textContent()).toContain("I said yes");
    await shot(page, "r2-capture");

    // 2. Understand: my words read (date + scripture as mine), then a pasted ChatGPT answer (suggestions).
    await page.getByTestId("next-step").click();
    await page.getByTestId("read-words").click();
    await expect.poll(() => page.locator('[data-field="eventDate"] input').inputValue()).toContain("2024");
    await page.getByTestId("organize-answer").fill("Possible memorial name [suggested]: The Day I Registered\nWhat I learned about God [unclear]: He provides\nScripture [suggested]: Psalm 77:11 — remembering His works\nCategories [suggested]: Provision, Business");
    await page.getByTestId("use-answer").click();
    await expect.poll(() => page.locator('[data-field="memorialName"] .remember-origin').textContent()).toContain("Suggestion");
    await expect.poll(() => page.locator('[data-field="learnedGod"] .remember-origin').textContent()).toContain("Unclear");
    await shot(page, "r3-understand");

    // 3. Writing style: a lightly edited version; the original stays as captured; the suggested scripture needs approval.
    await page.getByTestId("next-step").click();
    await page.locator('[data-style="light"]').click();
    await page.getByTestId("style-version").fill("Lightly edited placeholder: I obeyed, and God provided.");
    await page.locator("details summary", { hasText: "My original words" }).click();
    await expect.poll(() => page.getByTestId("original-words").textContent()).toContain("Placeholder sentence 30.");
    const psalm = page.getByTestId("scriptures").locator("li", { hasText: "Psalm 77:11" }).getByRole("checkbox");
    expect(await psalm.isChecked()).toBe(false);
    await psalm.check();

    // 4. Categories (suggested ones shown; I choose).
    await page.getByTestId("next-step").click();
    await page.locator('[data-category="Provision"]').click();
    await page.locator('[data-category="Business"]').click();

    // 5. Pictures: a certificate and a screenshot.
    await page.getByTestId("next-step").click();
    await page.getByTestId("media-upload").setInputFiles([await png(page, 1179, 1498, "certificate.png", "#6b4f3a"), await png(page, 1179, 278, "screenshot.png", "#334155")]);
    await expect.poll(() => page.locator("[data-media]").count(), { timeout: 10_000 }).toBe(2);
    await page.getByLabel("Caption 1").fill("Certificate");
    await page.getByLabel("Kind 1").selectOption("certificate");
    await shot(page, "r4-media");

    // 6. Layout: real previews; Provision Record recommended first for a certificate + Provision.
    await page.getByTestId("next-step").click();
    await expect.poll(() => page.locator("[data-layout]").first().getAttribute("data-layout")).toBe("provision-record");
    await page.locator('[data-layout="provision-record"]').click();
    await shot(page, "r5-layout");

    // 7–8. Customize (preview), then save and make a book with it.
    await page.getByTestId("next-step").click();
    await page.getByTestId("customize-step").waitFor();
    await page.getByTestId("next-step").click();
    await page.getByTestId("save-memorial").click();
    await page.getByLabel("New book title").fill("Building Dove Expressions");
    await page.getByTestId("new-book-with").click();
    await expect.poll(() => page.getByTestId("book-picks").locator("li").count()).toBe(1);

    // A second memorial (quick capture), then into the same book.
    await page.getByRole("button", { name: "‹ REMEMBER" }).click();
    await page.getByTestId("quick-capture").click();
    await page.getByTestId("entry-title").fill("I Did It");
    await page.getByTestId("capture-text").fill("Graduated. Placeholder.");
    await page.getByTestId("add-words").click();
    await page.getByTestId("quick-save").click();
    await page.getByTestId("remember-home").waitFor();
    expect(await page.locator("#h-unfinished + ul [data-entry]").count()).toBeGreaterThan(0);

    // The book: add the second memorial, reorder, check the page count.
    await page.locator("[data-book] .remember-book__cover").first().click();
    await page.getByTestId("add-to-book").selectOption({ label: "I Did It" });
    await expect.poll(() => page.getByTestId("book-items").locator("li[data-kind=entry]").count()).toBe(2);
    await page.getByRole("button", { name: "Move I Did It up" }).click();
    await expect.poll(() => page.getByTestId("book-items").locator("li[data-kind=entry]").first().textContent()).toContain("I Did It");
    const count = await page.getByTestId("book-count").textContent();
    const pages = Number(/(\d+) page/.exec(count ?? "")?.[1]);
    expect(pages).toBeGreaterThanOrEqual(3);
    await shot(page, "r6-book");

    // Close and reopen: everything is still there.
    await page.reload();
    await page.locator('[data-create="remember"]').click();
    await expect.poll(() => page.locator("[data-book]").count()).toBe(1);
    await page.locator("[data-book] .remember-book__cover").first().click();
    await expect.poll(() => page.getByTestId("book-items").locator("li[data-kind=entry]").first().textContent()).toContain("I Did It");
    await page.getByTestId("book-items").getByRole("button", { name: "Registered My Business", exact: true }).click();
    await expect.poll(() => page.getByTestId("entry-title").inputValue()).toBe("Registered My Business");
    await page.locator('.steps__dot[data-step="0"]').click();
    await expect.poll(() => page.locator('[data-source="recording"] audio').count()).toBe(1);
    await page.getByRole("button", { name: "‹ REMEMBER" }).click();

    // Export the book through Product Studio's own Print / Save PDF: one sheet per page, at the book's size.
    await page.locator("[data-book] .remember-book__cover").first().click();
    await page.getByTestId("book-export").click();
    await page.waitForSelector(".ps-page--editor");
    expect(await page.getByRole("button", { name: "‹ Back to REMEMBER" }).count()).toBe(1);
    const dialog = page.getByRole("dialog", { name: "Export" });
    await dialog.waitFor();
    const whole = dialog.getByRole("button", { name: "Whole product", exact: true });
    if (await whole.count()) await whole.click();
    await page.evaluate(() => { window.print = () => { (window as unknown as { printed: string }).printed = document.getElementById("print-root")!.innerHTML; }; });
    await dialog.getByRole("button", { name: "Print / Save PDF", exact: true }).click();
    await expect.poll(() => page.evaluate(() => !!(window as unknown as { printed?: string }).printed), { timeout: 60_000 }).toBe(true);
    // No errors in the app up to here (putting the printed pages back by hand below is the test's own step).
    expect(errors).toEqual([]);
    await page.evaluate(() => { document.getElementById("print-root")!.innerHTML = (window as unknown as { printed: string }).printed; });
    expect(await page.locator("#print-root .ps-print-sheet").count()).toBe(pages);
    // The pictures print (two placements on the provision page).
    expect(await page.locator("#print-root image, #print-root img").count()).toBeGreaterThanOrEqual(2);
    await page.emulateMedia({ media: "print" });
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    if (SHOTS) writeFileSync(`${SHOTS}/book.pdf`, pdf);
    const count2 = Math.max(...[...pdf.toString("latin1").matchAll(/\/Type\s*\/Pages[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages/g)].map((m) => Number(m[1] ?? m[2])), 0);
    expect(count2).toBe(pages);
    await ctx.close();
  }, 240_000);
});
