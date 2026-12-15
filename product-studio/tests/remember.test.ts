/**
 * REMEMBER Phase 1 — the six Memorial Book page types (spec §20), rebuilt with PLACEHOLDER words and pictures
 * (Sydni's real testimonies and photos are never put in this public repository): each becomes a memorial page
 * with its pictures in their slots and its story at the body size, long stories continue onto more pages, colors
 * change without rebuilding, one entry can be in two books, and the assembled project validates.
 */
import { describe, expect, it } from "vitest";
import { assembleBook, printedMedia, stepIdOf } from "../src/engines/remember/assemble";
import { newBook, newEntry, originalText, storyText, type MemorialEntry, type MemorialMedia } from "../src/engines/remember/model";
import { artworkFor, resolveDocument, solvePage } from "../src/engines/document/resolve";
import { validateProject } from "../src/engines/validation/validate";
import { heuristicMeasurer } from "../src/engines/typography/textMeasure";
import type { TextNode } from "../src/types/layout";

const words = (n: number, seed = "remember") => Array.from({ length: n }, (_, i) => `${seed}${i % 7 === 6 ? "." : ""}`).join(" ");
const para = (n: number) => `${words(n, "Faithful")}\n\n${words(n, "Grace")}`;
const pic = (i: number, w = 1600, h = 1200, caption = ""): MemorialMedia => ({ id: `m${i}`, assetId: `${"a".repeat(63)}${i.toString(16)}`, name: `p${i}.jpg`, mime: "image/jpeg", w, h, caption, kind: "photo", fit: "fill", crop: { x: 0.5, y: 0.5, zoom: 1 } });
const entry = (title: string, layout: MemorialEntry["layout"], story: string, media: MemorialMedia[], extra: Partial<MemorialEntry> = {}) =>
  newEntry({ title, layout, media, sources: [{ id: "s1", kind: "typed", text: story, addedAt: "2026-12-15T00:00:00Z" }], fields: { eventDate: { value: "December 2024", origin: "mine" } }, ...extra });

// The six page types of the original Memorial Book (§20), with placeholder words.
const YEAR_OF_DONE = entry("Year of Done 2024", "year-of-done", para(110), [pic(1, 1200, 1600), pic(2), pic(3), pic(4, 900, 1600), pic(5), pic(6)]);
const GRADUATION = entry("I Did It", "photo-celebration", "Graduated.", [pic(7, 1536, 2048), pic(8, 945, 2048)]);
const BUSINESS = entry("Registered My Business", "provision-record", para(90), [pic(9, 1179, 1498, "Certificate"), pic(10, 1179, 278, "First payment")]);
const MINISTRY = entry("Ministry Milestone", "god-spoke-it", para(420), [pic(11, 1280, 720)], { reflection: words(45, "Prophetic") });
const OBEDIENCE = entry("Everyday Obedience", "long-form", para(520), [pic(12, 348, 348)]);
const CREATIVE = entry("It Is Finished", "it-is-finished", para(60), [pic(13, 1545, 2000)]);
const SIX = [YEAR_OF_DONE, GRADUATION, BUSINESS, MINISTRY, OBEDIENCE, CREATIVE];

const bookOf = (entries: MemorialEntry[], over = {}) => ({ ...newBook({ title: "Book of Remembrance", titlePage: false, ...over }), entries: entries.map((e) => e.id) });
const pagesOf = (doc: ReturnType<typeof resolveDocument>, e: MemorialEntry) => doc.recipe.pages.map((p, i) => [p, i] as const).filter(([p]) => p.recipeItemId === stepIdOf(e)).map(([, i]) => i);
const texts = (doc: ReturnType<typeof resolveDocument>, i: number) => solvePage(doc, i).nodes.filter((n): n is TextNode => n.type === "text");

describe("REMEMBER: the six Memorial Book page types", () => {
  const project = assembleBook(bookOf(SIX), SIX);
  const doc = resolveDocument(project);

  it("each entry becomes a memorial page with its title, and every picture in its own slot", () => {
    for (const e of SIX) {
      const [first] = pagesOf(doc, e);
      expect(first, e.title).toBeDefined();
      expect(texts(doc, first).some((t) => t.id === "mem-title" && t.text === e.title)).toBe(true);
      const slots = solvePage(doc, first).nodes.filter((n) => n.type === "group" && /^mem-photo-/.test(n.id));
      expect(slots.length, e.title).toBe(printedMedia(e).length);
      const art = artworkFor(doc, first);
      expect(art.length, e.title).toBe(printedMedia(e).length);
      // Each picture sits inside its slot (the slot as laid out, in trim inches + the trim offset).
      art.forEach((a, k) => {
        const s = slots[k].rect;
        expect(a.box.w).toBeCloseTo(s.w, 6);
        expect(a.box.h).toBeCloseTo(s.h, 6);
      });
    }
  });

  it("stories print at the body size (never shrunk); long ones continue on more pages, nothing lost", () => {
    const bodySize = doc.typography.roles.body.sizePt;
    for (const e of SIX) {
      const pages = pagesOf(doc, e);
      const story = pages.flatMap((i) => texts(doc, i).filter((t) => t.id.startsWith("mem-story")));
      for (const t of story.filter((t) => t.role === "body")) expect(t.fit!.sizePt).toBe(bodySize);
      // Every word of the story is printed, in order.
      // A drop cap prints the first letter large, beside the rest of the first word.
      const cap = pages.flatMap((i) => texts(doc, i).filter((t) => t.id === "mem-dropcap"))[0]?.text ?? "";
      const printed = (cap + story.map((t) => t.text).join(" ")).split(/\s+/).filter((w) => w !== "SCRIPTURES");
      expect(printed.join(" "), e.title).toBe(storyText(e).split(/\s+/).filter(Boolean).join(" "));
    }
    expect(pagesOf(doc, OBEDIENCE).length).toBeGreaterThan(1);
    expect(pagesOf(doc, MINISTRY).length).toBeGreaterThan(1);
    expect(texts(doc, pagesOf(doc, OBEDIENCE)[1]).some((t) => t.text === "EVERYDAY OBEDIENCE · CONTINUED")).toBe(true);
    expect(pagesOf(doc, GRADUATION).length).toBe(1);
  });

  it("the prophetic reflection is set apart on God Spoke It", () => {
    expect(texts(doc, pagesOf(doc, MINISTRY)[0]).some((t) => t.id === "mem-reflection")).toBe(true);
  });

  it("no text runs outside the page or overlaps (the validator finds no errors on any memorial page)", () => {
    const report = validateProject(project, heuristicMeasurer);
    // (A paperback needs 24+ pages: a whole-book rule, reported to the maker; not a layout problem.)
    const errors = report.issues.filter((i) => i.severity === "error" && i.rule !== "page-count");
    expect(errors.map((e) => `${e.rule}: ${e.message}`)).toEqual([]);
  });

  it("colors change without rebuilding: another preset keeps every page and picture", () => {
    const navy = resolveDocument(assembleBook(bookOf(SIX, { preset: "navy-bronze" }), SIX));
    expect(navy.recipe.pages.length).toBe(doc.recipe.pages.length);
    expect(navy.project.colors.paletteId).not.toBe(doc.project.colors.paletteId);
    expect(navy.project.artwork!.placements.length).toBe(project.artwork!.placements.length);
  });

  it("the same entry in two books, without copying it; reordering moves its pages", () => {
    const a = bookOf([GRADUATION, BUSINESS]), b = bookOf([BUSINESS, GRADUATION], { title: "Building Dove Expressions" });
    const da = resolveDocument(assembleBook(a, SIX)), dbk = resolveDocument(assembleBook(b, SIX));
    expect(da.recipe.pages[0].recipeItemId).toBe(stepIdOf(GRADUATION));
    expect(dbk.recipe.pages[0].recipeItemId).toBe(stepIdOf(BUSINESS));
  });

  it("only the book's own entries go into the project", () => {
    const p = assembleBook(bookOf([GRADUATION]), SIX);
    expect(JSON.stringify(p)).not.toContain("Ministry Milestone");
    expect(p.artwork!.placements.every((x) => x.targets[0].item === stepIdOf(GRADUATION))).toBe(true);
  });

  it("the original words are kept; a style with no version prints the original (never invented)", () => {
    const e = { ...GRADUATION, style: "polished" as const };
    expect(storyText(e)).toBe(originalText(e));
    expect(storyText({ ...e, versions: { polished: "Polished words." } })).toBe("Polished words.");
    expect(originalText({ ...e, versions: { polished: "Polished words." } })).toBe("Graduated.");
  });
});
