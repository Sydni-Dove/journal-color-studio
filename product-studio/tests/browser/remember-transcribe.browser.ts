/**
 * "Transcribe this recording" in REMEMBER (a fictional spoken clip; the online service is stood in for here,
 * the live function is checked separately): signed out nothing is sent; signed in, the person's own file goes
 * through a short-lived link, and the words come back as a labeled, correctable machine transcript beside the
 * kept recording, apart from typed words.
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

const UID = "00000000-0000-4000-8000-000000000001";
// A tiny stand-in audio file (its bytes don't matter: the service is stood in for).
const CLIP = { name: "voice memo.webm", mimeType: "audio/webm", buffer: Buffer.from("fictional audio") };

async function open(signedIn: boolean) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const seen: string[] = [];
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await ctx.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await ctx.route("**/auth/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: UID, aud: "authenticated", role: "authenticated", email: "test@example.com" }) }));
  await ctx.route("**/storage/v1/**", async (route) => {
    const u = new URL(route.request().url());
    seen.push(`${route.request().method()} ${u.pathname}`);
    if (u.pathname.includes("/object/sign/")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ signedURL: `/object/sign/product-studio-artwork/${UID}/x?token=t` }) });
    if (u.pathname.includes("/object/list/")) return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ Key: "k", Id: "i" }) });
  });
  await ctx.route("**/functions/v1/transcribe-audio", async (route) => {
    seen.push(`invoke ${JSON.parse(route.request().postData() ?? "{}").audioUrl ?? ""}`);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ transcript: "The first payment arrived nine days later.", provider: "groq-whisper" }) });
  });
  const page = await ctx.newPage();
  await page.goto(server!.resolvedUrls!.local[0]);
  await page.evaluate(({ signedIn, UID }) => {
    localStorage.clear();
    if (signedIn) {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      localStorage.setItem("dove-product-studio:auth", JSON.stringify({
        access_token: "test-token", token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r",
        user: { id: UID, aud: "authenticated", role: "authenticated", email: "test@example.com", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
      }));
    }
  }, { signedIn, UID });
  await page.reload();
  await page.locator('[data-create="remember"]').click();
  await page.getByTestId("create-memorial").click();
  await page.getByTestId("entry-title").fill("The Door Opened");
  await page.getByTestId("capture-text").fill("My own typed words about the apartment.");
  await page.getByTestId("add-words").click();
  await page.getByTestId("capture-audio").setInputFiles(CLIP);
  await expect.poll(() => page.locator('[data-source="audio-upload"]').count()).toBe(1);
  return { ctx, page, seen };
}

const rec = (page: Page) => page.locator('[data-source="audio-upload"]');

describe("REMEMBER: Transcribe this recording", () => {
  it("signed out: explains, sends nothing", async () => {
    const { ctx, page, seen } = await open(false);
    await rec(page).getByTestId("transcribe").click();
    await expect.poll(() => rec(page).textContent()).toContain("Sign in");
    expect(seen.filter((s) => s.startsWith("invoke"))).toEqual([]);
    expect(await page.getByTestId("machine-transcript").count()).toBe(0);
    await ctx.close();
  });

  it("signed in: own file, one-minute link, a labeled machine transcript I can correct; recording and typed words kept", async () => {
    const { ctx, page, seen } = await open(true);
    await expect.poll(() => rec(page).getByTestId("transcribe").textContent()).toBe("Transcribe this recording");
    await rec(page).getByTestId("transcribe").click();
    const m = page.getByTestId("machine-transcript");
    await expect.poll(() => m.count(), { timeout: 10_000 }).toBe(1);
    // The file uploaded and linked is the person's own (<user id>/<content id>), and the link is what was sent.
    const up = seen.find((s) => s.startsWith("POST /storage/v1/object/product-studio-artwork/"));
    expect(up).toMatch(new RegExp(`/product-studio-artwork/${UID}/[0-9a-f]{64}$`));
    expect(seen.some((s) => s.startsWith("POST /storage/v1/object/sign/product-studio-artwork/" + UID + "/"))).toBe(true);
    expect(seen.find((s) => s.startsWith("invoke"))).toContain(`/object/sign/product-studio-artwork/${UID}/`);
    // Labeled as a machine transcript, separate from my typed words and from the recording.
    const li = page.locator('[data-source="transcript"]');
    await expect.poll(() => li.locator("strong").first().textContent()).toBe("Machine transcript");
    await expect.poll(() => m.textContent()).toContain("not typed by you");
    expect(await page.locator('[data-source="typed"] .remember-original').textContent()).toBe("My own typed words about the apartment.");
    expect(await rec(page).locator(".remember-original").count()).toBe(0);
    // I can correct it.
    await m.getByLabel("Machine transcript").fill("The first payment arrived nine days later, just as He said.");
    await m.getByRole("button", { name: "Save corrections" }).click();
    await expect.poll(() => m.textContent()).toContain("You've checked it");
    await expect.poll(() => rec(page).getByTestId("transcribe").textContent()).toBe("Transcribe again");
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/transcribe-recording.png`, fullPage: true });
    await ctx.close();
  });
});
