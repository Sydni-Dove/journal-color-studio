/** The Feeler Journal (Prototype 3): page plan and geometry from the build spec. */
import { describe, expect, it } from "vitest";
import { DEFAULT_FEELER_SETTINGS, feelerPages, isEntryPage, pageGeometry } from "../src/presets/feelerJournal/plan";
import { parsePack } from "../src/presets/feelerJournal/pack";
import placeholder from "./fixtures/feelerPlaceholderPack.json";

describe("The Feeler Journal plan", () => {
  it("starts at 8 × 10 interior, 8.5 × 11 cover, and is 48 pages with one guided entry", () => {
    expect(DEFAULT_FEELER_SETTINGS).toMatchObject({ interior: "8x10", cover: "8.5x11", colors: "orange", corners: "orange" });
    const pages = feelerPages(DEFAULT_FEELER_SETTINGS);
    expect(pages).toHaveLength(48);
    const at = (pdf: number) => pages[pdf - 1];
    expect(at(1).kind).toBe("cover");
    expect(at(3)).toMatchObject({ kind: "title", number: null, side: "right" });
    expect(at(4)).toMatchObject({ kind: "interiorGuide", number: 2, side: "left" });
    expect(at(7)).toMatchObject({ kind: "teaching", n: 2, number: 5 });
    expect(at(22)).toMatchObject({ kind: "tracker", which: "discernment", side: "left", number: 20 });
    expect(at(23)).toMatchObject({ kind: "tracker", which: "pattern", side: "right", number: 21 });
    // The guided entry starts on a left-hand page (sections open as spreads): pages 26–35.
    expect(at(28)).toMatchObject({ kind: "entry", section: "record", continued: false, side: "left", number: 26 });
    expect(pages.filter((p) => p.kind === "entry" || ((p.kind === "entryReview" || p.kind === "whereIAmNow") && !p.sample)).map((p) => p.number)).toEqual([26, 27, 28, 29, 30, 31, 32, 33, 34, 35]);
    expect(at(38)).toMatchObject({ kind: "patterns", number: 36 });
    expect(at(40)).toMatchObject({ kind: "divider", id: "templates", number: null });
    expect(at(48)).toMatchObject({ kind: "template", id: "map", number: 46, side: "left" });
    // Entry No. sits on entry pages only (not on the samples).
    expect(pages.filter(isEntryPage)).toHaveLength(10);
  });

  it("entries per journal is a setting: 10 pages each, every entry starting on a left-hand page", () => {
    for (const n of [10, 15, 20, 25]) {
      const pages = feelerPages({ ...DEFAULT_FEELER_SETTINGS, entries: n });
      expect(pages).toHaveLength(48 + 10 * (n - 1));
      const starts = pages.filter((p) => p.kind === "entry" && p.section === "record" && !p.continued);
      expect(starts).toHaveLength(n);
      expect(starts.every((p) => p.side === "left")).toBe(true);
      expect(starts.map((p) => p.entryOf)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    }
  });

  it("without the review-only Interior Guide, a blank keeps every page on its side", () => {
    const pages = feelerPages({ ...DEFAULT_FEELER_SETTINGS, interiorGuide: false });
    expect(pages).toHaveLength(48);
    expect(pages[3]).toMatchObject({ kind: "blank", number: null });
    expect(pages[27]).toMatchObject({ kind: "entry", side: "left" });
  });

  it("the same margins at every size give the spec's line counts and lengths", () => {
    expect(pageGeometry("8x10", "right")).toMatchObject({ lines: 29, left: 0.75 });
    expect(pageGeometry("8x10", "left").left).toBe(0.5);
    expect(pageGeometry("8x10", "right").lineLength).toBeCloseTo(5.6, 6);
    expect(pageGeometry("7x10", "right")).toMatchObject({ lines: 29 });
    expect(pageGeometry("7x10", "right").lineLength).toBeCloseTo(4.6, 6);
    expect(pageGeometry("8.5x11", "right")).toMatchObject({ lines: 33 });
    expect(pageGeometry("8.5x11", "right").lineLength).toBeCloseTo(6.1, 6);
  });

  it("reads a pack and refuses anything else with a plain message", () => {
    const text = JSON.stringify(placeholder);
    expect(parsePack(text).content.SECTIONS.brainstorm.prompts).toHaveLength(9);
    expect(() => parsePack("not json")).toThrow(/isn't a Feeler Journal pack/);
    expect(() => parsePack(JSON.stringify({ kind: "something-else" }))).toThrow(/isn't a Feeler Journal pack/);
    const noCover = JSON.parse(text);
    delete noCover.images.cover;
    expect(() => parsePack(JSON.stringify(noCover))).toThrow(/cover image is missing/);
    // Packs from before Dec 4 have no original corners: still a pack.
    const older = JSON.parse(text);
    delete older.images.cornerTopOriginal;
    delete older.images.cornerBottomOriginal;
    expect(parsePack(JSON.stringify(older)).images.cornerTopOriginal).toBeUndefined();
    const noLabels = JSON.parse(text);
    delete noLabels.content.LABELS;
    expect(() => parsePack(JSON.stringify(noLabels))).toThrow(/missing: LABELS/);
  });
});
