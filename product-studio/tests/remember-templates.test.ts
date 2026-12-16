/**
 * REMEMBER refinement §3–4, §8–10, §12 with FICTIONAL sample memorials (engines/remember/samples.ts):
 *   every style × every layout variation validates (nothing outside the page, nothing overlapping), prints every word
 *   of the story at full size, and keeps continuation pages balanced; Prophetic Milestones keep their parts apart and
 *   respect privacy; Encourage Yourself finds only the person's own entries; the year review never pre-selects.
 */
import { describe, expect, it } from "vitest";
import { assembleBook, stepIdOf } from "../src/engines/remember/assemble";
import { DESIGN_STYLE_IDS, newBook, storyText, updatesText, type MemorialEntry } from "../src/engines/remember/model";
import { LAYOUT_VARIANTS } from "../src/engines/remember/styles";
import { SAMPLES, sampleEntry } from "../src/engines/remember/samples";
import { encouragementBook, findEncouragement } from "../src/engines/remember/encourage";
import { collageSuggestions, entriesInRange, localReview, parseReview, recapEntry, reviewBook, whenOf } from "../src/engines/remember/review";
import { resolveDocument, solvePage } from "../src/engines/document/resolve";
import { validateProject } from "../src/engines/validation/validate";
import { heuristicMeasurer } from "../src/engines/typography/textMeasure";
import type { TextNode } from "../src/types/layout";

const ENTRIES = SAMPLES.map((s) => sampleEntry(s, (_p, i) => `${s.id.padEnd(60, "0").slice(0, 60)}${i.toString(16).padStart(4, "0")}`));
const one = (e: MemorialEntry, style: string) => assembleBook({ ...newBook({ title: e.title, style: style as never }), titlePage: false, entries: [e.id] }, [e]);
const texts = (doc: ReturnType<typeof resolveDocument>, i: number) => solvePage(doc, i).nodes.filter((n): n is TextNode => n.type === "text");

function printedStory(e: MemorialEntry, doc: ReturnType<typeof resolveDocument>) {
  const pages = doc.recipe.pages.map((p, i) => [p, i] as const).filter(([p]) => p.recipeItemId === stepIdOf(e)).map(([, i]) => i);
  const all = pages.flatMap((i) => texts(doc, i));
  const cap = all.find((t) => t.id === "mem-dropcap")?.text ?? "";
  const story = all.filter((t) => t.id.startsWith("mem-story"));
  // A drop cap is the story's first letter; a one-letter first word ("I") stands alone beside the story.
  const first = storyText(e).trim().split(/\s+/)[0] ?? "";
  return { pages, story, words: (cap + (cap && first === cap ? " " : "") + story.map((t) => t.text).join(" ")).split(/\s+/).filter(Boolean) };
}

describe("REMEMBER templates: every style and variation with fictional samples", () => {
  for (const style of DESIGN_STYLE_IDS) {
    it(`${style}: every sample, every variation — validates, every word printed, body never shrunk`, () => {
      const problems: string[] = [];
      for (const e0 of ENTRIES) {
        for (const v of LAYOUT_VARIANTS[e0.layout]) {
          const e = { ...e0, design: { ...(e0.design ?? {}), variant: v.id } };
          const project = one(e, style);
          const report = validateProject(project, heuristicMeasurer);
          const errors = report.issues.filter((i) => i.severity === "error" && i.rule !== "page-count");
          problems.push(...errors.map((x) => `${e.title} / ${v.id}: ${x.rule}: ${x.message}`));
          const doc = resolveDocument(project);
          const { story, words } = printedStory(e, doc);
          const want = [storyText(e), updatesText(e)].join(" ").split(/\s+/).filter(Boolean);
          // The prophetic sample's record prints as its own sections after the story: the story's words come first, in order.
          expect(words.slice(0, want.length).join(" "), `${style} ${e.title} ${v.id}`).toBe(want.join(" "));
          // Every word of the title prints, whatever its length or the style's capitals.
          const title = solvePage(doc, story.length ? doc.recipe.pages.findIndex((p) => p.recipeItemId === stepIdOf(e)) : 0).nodes.find((n): n is TextNode => n.type === "text" && n.id === "mem-title");
          if (title) expect(title.fit!.lines!.join(" ").toLowerCase(), `${style} ${e.title} ${v.id} title`).toBe(e.title.split(/\s+/).join(" ").toLowerCase());
          const bodies = new Set(story.filter((t) => t.role === "body").map((t) => t.fit!.sizePt));
          expect(bodies.size, `${style} ${e.title} ${v.id} body sizes`).toBeLessThanOrEqual(1);
        }
      }
      expect(problems).toEqual([]);
    });
  }

  it("a long story continues on more pages and the last page is never a stub (balanced)", () => {
    const e = ENTRIES.find((x) => x.id === "sample-ministry")!;
    const long = { ...e, sources: [{ ...e.sources[0], text: Array.from({ length: 14 }, () => e.sources[0].text).join("\n\n") }] };
    const doc = resolveDocument(one(long, "luxury-editorial"));
    const { pages } = printedStory(long, doc);
    expect(pages.length).toBeGreaterThan(1);
    const lines = (i: number) => texts(doc, i).filter((t) => t.id.startsWith("mem-story")).reduce((n, t) => n + t.text.split("\n").length, 0);
    expect(lines(pages[pages.length - 1])).toBeGreaterThanOrEqual(6);
  });
});

describe("Prophetic Milestones keep their parts apart and respect privacy", () => {
  const e = ENTRIES.find((x) => x.id === "sample-prophetic")!;
  it("prints the word set apart, the recipient anonymized, fulfillment as the person judged it", () => {
    const doc = resolveDocument(one(e, "burgundy-gold"));
    const all = doc.recipe.pages.flatMap((_, i) => texts(doc, i)).map((t) => t.text).join("\n");
    expect(all).toMatch(/for a sister in christ/i);
    expect(all).toMatch(/Possibly fulfilled/);
    expect(all).toMatch(/bridge that is still being built/);
  });
  it("a private record is saved but never printed", () => {
    const priv = { ...e, prophetic: { ...e.prophetic!, privateOnly: true } };
    const doc = resolveDocument(one(priv, "burgundy-gold"));
    const all = doc.recipe.pages.flatMap((_, i) => texts(doc, i)).map((t) => t.text).join("\n");
    expect(all).not.toMatch(/bridge that is still being built/);
    expect(all).not.toMatch(/fulfilled/i);
  });
});

describe("Encourage Yourself finds my own memorials, and invents nothing", () => {
  it("by area: categories first, then my words", () => {
    const r = findEncouragement(ENTRIES, { area: "provision" });
    expect(r[0].entry.id).toMatch(/answered|business/);
    expect(r.every((m) => ENTRIES.includes(m.entry))).toBe(true);
  });
  it("by my own words", () => {
    const r = findEncouragement(ENTRIES, { text: "afraid I would fail with the business" });
    expect(r.map((m) => m.entry.id)).toContain("sample-business");
  });
  it("the printable page is only the chosen memorials, after a title and 1 Samuel 30:6", () => {
    const chosen = ENTRIES.slice(0, 2);
    const b = encouragementBook(chosen, "Waiting on God");
    expect(b.entries).toEqual(chosen.map((e) => e.id));
    const doc = resolveDocument(assembleBook(b, chosen));
    expect(doc.recipe.pages.length).toBeGreaterThanOrEqual(4);
  });
});

describe("My Year With God", () => {
  it("lists the range, chooses nothing by itself, and suggests only from what was chosen", () => {
    const inRange = entriesInRange(ENTRIES, "2025-01-01", "2025-12-31");
    expect(inRange.map((e) => whenOf(e).slice(0, 4)).every((y) => y === "2025")).toBe(true);
    const chosen = inRange.filter((e) => /graduation|ministry/.test(e.id));
    const r = localReview(chosen);
    expect(r.milestones).toMatch(/I Did It|Our First Gathering/);
    expect(r.answered ?? "").not.toMatch(/The Door Opened/); // not chosen
  });
  it("reads a pasted answer back under its headings", () => {
    const r = parseReview("Significant milestones:\n- Graduated\n- Started a gathering\nAnswered prayers: —\nWhat I am carrying forward:\n• Keep setting out the chairs");
    expect(r.milestones).toBe("• Graduated\n• Started a gathering");
    expect(r.answered ?? "").toBe("");
    expect(r.forward).toBe("• Keep setting out the chairs");
  });
  it("makes a recap memorial and a book that validate", () => {
    const chosen = ENTRIES.filter((e) => whenOf(e).startsWith("2025"));
    const pics = collageSuggestions(chosen, 6);
    expect(new Set(pics.map((m) => m.id)).size).toBe(pics.length);
    const recap = recapEntry(localReview(chosen), "2025", pics, { from: "2025-01-01", to: "2025-12-31" });
    const book = reviewBook(recap, chosen, "2025", "annual-yearbook");
    const project = assembleBook(book, [recap, ...chosen]);
    const errors = validateProject(project, heuristicMeasurer).issues.filter((i) => i.severity === "error" && i.rule !== "page-count");
    expect(errors.map((x) => `${x.rule}: ${x.message}`)).toEqual([]);
  });
});
