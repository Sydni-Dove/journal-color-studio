/**
 * One size for every page title (Sydni, Dec 12, 2026: in the Meetings With God planner the month titles were bigger
 * than the week, day and other page titles, and Notes followed its own size).
 */
import { describe, expect, it } from "vitest";
import { projectFromTemplate } from "../src/components/wizard/BookTemplates";
import { resolveDocument, solvePage } from "../src/engines/document/resolve";
import { BOOK_TEMPLATES } from "../src/presets/layouts/recipePresets";
import { setAllPageTitles } from "../src/components/editor/DesignPanels";
import type { TextNode } from "../src/types/layout";
import type { ProductProject } from "../src/types/project";

const planner = (): ProductProject => {
  const t = BOOK_TEMPLATES.find((x) => x.id === "book-meetings-with-god-daily")!;
  const p = projectFromTemplate(t, { sizeId: "8.5x11", bindingId: "", weekStart: 0, year: 2027 } as never, { startDate: "2026-12-27", endDate: "2027-01-31" });
  return { ...p, layoutOptions: { ...p.layoutOptions, writingTitle: { style: "pageTitle" as const, rule: true, sizePt: 16 } } };
};
const titles = (p: ProductProject) => {
  const doc = resolveDocument(p);
  const out = new Map<string, number>();
  doc.recipe.pages.forEach((pg, i) => {
    if (out.has(pg.layoutId) || pg.layoutId.includes("cover")) return;
    const s = solvePage(doc, i);
    const t = s.nodes.find((n) => n.type === "text" && (/header-title$/.test(n.id) || n.id === "journal-heading")) as TextNode | undefined;
    if (t) out.set(pg.layoutId, t.fit?.sizePt ?? doc.typography.roles[t.role].sizePt);
  });
  return out;
};

describe("All page titles: one size", () => {
  it("before: month, week/day and page titles differ", () => {
    expect(new Set(titles(planner()).values()).size).toBeGreaterThan(1);
  });
  it("set once, every page title in the planner prints at that size (Notes too)", () => {
    const t = titles(setAllPageTitles(planner(), 22));
    expect([...t.keys()]).toEqual(expect.arrayContaining(["guided-page", "planner-monthly", "weekly-plan-spread", "meeting-with-god-spread", "planner-daily", "notes-page"]));
    expect(new Set(t.values())).toEqual(new Set([22]));
  });
  it("clears the notes page's own size, so it follows the shared one", () => {
    const p = setAllPageTitles(planner(), 20);
    expect(p.layoutOptions.writingTitle?.sizePt).toBeUndefined();
    expect(p.layoutOptions.writingTitle?.style).toBe("pageTitle");
  });
});
