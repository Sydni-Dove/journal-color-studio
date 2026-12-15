/**
 * REMEMBER refinement §2 — editor customizations persist. A book is generated, "edited in the Product Studio editor"
 * (fonts, a page's wording, a picture's crop, a page added), then REMEMBER regenerates it after a new memorial is
 * added and a story changes: the editor's work is kept, REMEMBER's changes come through, nothing resets on its own,
 * and "Reset to template" (one page or the whole book) puts things back only when asked. Placeholder content only.
 */
import { describe, expect, it } from "vitest";
import { stepIdOf } from "../src/engines/remember/assemble";
import { rebuildBook, mergeRebuild, stateOf } from "../src/engines/remember/rebuild";
import { newBook, newEntry, type MemorialEntry, type MemorialMedia } from "../src/engines/remember/model";
import { resolveDocument } from "../src/engines/document/resolve";
import { validateProject } from "../src/engines/validation/validate";
import { heuristicMeasurer } from "../src/engines/typography/textMeasure";
import type { ProductProject } from "../src/types/project";
import type { BookStep } from "../src/types/recipe";

const pic = (i: number): MemorialMedia => ({ id: `m${i}`, assetId: `${"b".repeat(63)}${i.toString(16)}`, name: `p${i}.jpg`, mime: "image/jpeg", w: 1600, h: 1200, caption: `Picture ${i}`, kind: "photo", fit: "fill", crop: { x: 0.5, y: 0.5, zoom: 1 } });
const entry = (title: string, story: string, media: MemorialMedia[]): MemorialEntry =>
  newEntry({ title, layout: "full-testimony", media, sources: [{ id: "s1", kind: "typed", text: story, addedAt: "2026-12-15T00:00:00Z" }] });

const A = entry("Answered Prayer", "The door opened after a long season of waiting.", [pic(1)]);
const B = entry("New Ministry", "We began meeting on Tuesday nights.", [pic(2)]);
const C = entry("Graduation Day", "The cap went up and so did the praise.", [pic(3)]);

const step = (p: ProductProject, id: string) => p.recipe.structure!.find((n) => n.id === id) as BookStep;
const block = (p: ProductProject, id: string, bid: string) => step(p, id).promptSet!.blocks.find((b) => b.id === bid)!;

/** What the editor does to the saved project: new fonts, a reworded title, a recropped picture, an added page. */
function edit(p: ProductProject): ProductProject {
  const q = structuredClone(p);
  q.typography.fonts = { ...q.typography.fonts, headings: "Abril Fatface" };
  const t = q.recipe.structure!.find((n) => n.id === stepIdOf(A)) as BookStep;
  t.promptSet!.blocks = t.promptSet!.blocks.map((b) => (b.id === "title" ? { ...b, label: "Answered Prayer — The Open Door" } : b));
  q.artwork!.placements = q.artwork!.placements.map((x) => (x.id === `${stepIdOf(A)}-photo-0` ? { ...x, crop: { x: 0.3, y: 0.6, zoom: 1.4 } } : x));
  const added = { ...structuredClone(t), id: "editor-notes", title: "Notes page" } as BookStep;
  const i = q.recipe.structure!.findIndex((n) => n.id === stepIdOf(A));
  q.recipe.structure!.splice(i + 1, 0, added);
  return q;
}

describe("REMEMBER: editor customizations survive regeneration", () => {
  const book0 = { ...newBook({ title: "Book of Remembrance", titlePage: false }), entries: [A.id, B.id] };
  const first = rebuildBook(book0, [A, B], null);
  const saved = edit(first.project);
  const book1 = { ...book0, generated: first.state, entries: [A.id, B.id, C.id] };
  const B2 = { ...B, sources: [{ ...B.sources[0], text: "We began meeting on Tuesday nights, and then on Fridays too." }] };

  const again = rebuildBook(book1, [A, B2, C], saved);
  const p = again.project;

  it("adding a memorial keeps the fonts, wording, crop and added page from the editor", () => {
    expect(p.typography.fonts.headings).toBe("Abril Fatface");
    expect(block(p, stepIdOf(A), "title").label).toBe("Answered Prayer — The Open Door");
    const pl = p.artwork!.placements.find((x) => x.id === `${stepIdOf(A)}-photo-0`)!;
    expect((pl as { crop?: unknown }).crop).toEqual({ x: 0.3, y: 0.6, zoom: 1.4 });
    const ids = p.recipe.structure!.map((n) => n.id);
    expect(ids).toEqual([stepIdOf(A), "editor-notes", stepIdOf(B), stepIdOf(C)]);
    expect(again.customized).toContain(stepIdOf(A));
    expect(again.customized).not.toContain(stepIdOf(B));
  });

  it("REMEMBER's own changes come through where the editor left things alone", () => {
    expect(block(p, stepIdOf(B), "story").label).toContain("and then on Fridays too");
    expect(step(p, stepIdOf(C))).toBeTruthy();
    expect(p.artwork!.placements.some((x) => x.id === `${stepIdOf(C)}-photo-0`)).toBe(true);
    expect(p.id).toBe(saved.id);
    expect(validateProject(p, heuristicMeasurer).issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(resolveDocument(p).recipe.pages.length).toBeGreaterThanOrEqual(4);
  });

  it("regenerating twice in a row changes nothing (no drift, no auto-reset)", () => {
    const book2 = { ...book1, generated: again.state };
    const third = rebuildBook(book2, [A, B2, C], p);
    expect(JSON.stringify(third.project)).toBe(JSON.stringify(p));
  });

  it("Reset this page puts one page back to its template; the rest stays customized", () => {
    const r = rebuildBook(book1, [A, B2, C], saved, [stepIdOf(A)]);
    expect(block(r.project, stepIdOf(A), "title").label).toBe("Answered Prayer");
    expect((r.project.artwork!.placements.find((x) => x.id === `${stepIdOf(A)}-photo-0`)! as { crop?: unknown }).crop).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(r.project.typography.fonts.headings).toBe("Abril Fatface");
    expect(r.project.recipe.structure!.some((n) => n.id === "editor-notes")).toBe(true);
  });

  it("Reset book design puts every page and the settings back; pages added in the editor are kept", () => {
    const r = rebuildBook(book1, [A, B2, C], saved, "all");
    expect(r.project.typography.fonts.headings).not.toBe("Abril Fatface");
    expect(block(r.project, stepIdOf(A), "title").label).toBe("Answered Prayer");
    expect(r.project.recipe.structure!.some((n) => n.id === "editor-notes")).toBe(true);
    expect(r.customized).toEqual([]);
  });

  it("a memorial taken out of the book leaves with its pages and pictures", () => {
    const r = rebuildBook({ ...book1, entries: [A.id, C.id] }, [A, B2, C], saved);
    expect(r.project.recipe.structure!.some((n) => n.id === stepIdOf(B))).toBe(false);
    expect(r.project.artwork!.placements.some((x) => x.id.startsWith(`${stepIdOf(B)}-photo-`))).toBe(false);
  });

  it("with no saved project the generated one is used as is", () => {
    const r = mergeRebuild(first.project, null, undefined);
    expect(r.project).toBe(first.project);
    expect(r.state).toEqual(stateOf(first.project));
  });
});
