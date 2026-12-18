import { describe, expect, it } from "vitest";
import { ExportStepError, withRetry, withTimeout } from "../../src/engines/print/guard";
import { sheetPixels, writeImagePdf, MAX_CANVAS_PX } from "../../src/engines/print/directPdf";

describe("export time limits and retry", () => {
  it("a step that never finishes fails with its own message", async () => {
    await expect(withTimeout(new Promise(() => undefined), 20, () => new ExportStepError("fonts", "The fonts took too long."))).rejects.toMatchObject({ step: "fonts", message: "The fonts took too long." });
  });
  it("a step that finishes in time is returned", async () => {
    await expect(withTimeout(Promise.resolve(7), 1000, () => new Error("late"))).resolves.toBe(7);
  });
  it("retries once, clearing the first try, then gives up", async () => {
    let tries = 0, cleared = 0;
    await expect(withRetry(async () => { if (++tries < 2) throw new Error("once"); return "ok"; }, () => cleared++)).resolves.toBe("ok");
    expect([tries, cleared]).toEqual([2, 1]);
    tries = 0;
    await expect(withRetry(async () => { tries++; throw new Error("always"); })).rejects.toThrow("always");
    expect(tries).toBe(2);
  });
});

describe("direct PDF", () => {
  it("writes one page per picture at the exact page size, with a valid cross-reference table", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const blob = writeImagePdf([
      { jpeg, pxW: 10, pxH: 20, widthIn: 8.75, heightIn: 11.25 },
      { jpeg, pxW: 10, pxH: 20, widthIn: 6, heightIn: 9 },
    ]);
    const text = Buffer.from(await blob.arrayBuffer()).toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Count 2");
    expect(text).toContain("/MediaBox [0 0 630 810]");
    expect(text).toContain("/MediaBox [0 0 432 648]");
    // Every object offset in the xref points at that object.
    const xref = Number(text.match(/startxref\n(\d+)/)![1]);
    const rows = text.slice(xref).split("\n").slice(3).filter((r) => / n $/.test(r));
    rows.forEach((r, k) => expect(text.slice(Number(r.slice(0, 10)), Number(r.slice(0, 10)) + 12)).toMatch(new RegExp(`^${k + 1} 0 obj`)));
  });
  it("keeps a page within a phone's largest canvas", () => {
    expect(sheetPixels(8.5, 11, 150)).toEqual({ w: 1275, h: 1650 });
    const big = sheetPixels(11, 17, 300);
    expect(big.w * big.h).toBeLessThanOrEqual(MAX_CANVAS_PX);
    expect(big.w / big.h).toBeCloseTo(11 / 17, 2);
  });
});
