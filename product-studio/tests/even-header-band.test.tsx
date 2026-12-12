/**
 * Meetings With God planner (Sydni, Dec 12, 2026): the burgundy header band was deeper on the calendars, Goals and
 * Notes pages than on the weekly and daily pages. A header band is now one depth on every interior page, and a
 * notes page's title rule is the same line as every other page's.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { projectFromTemplate } from "../src/components/wizard/BookTemplates";
import { compositionFor, contentGeometryFor, geometryFor, resolveDocument, solvePage } from "../src/engines/document/resolve";
import { BOOK_TEMPLATES } from "../src/presets/layouts/recipePresets";
import { planDecoration } from "../src/themes/decorationPlan";
import { PrintablePage } from "../src/primitives/PrintablePage";
import type { ProductProject } from "../src/types/project";

function planner(over: Partial<ProductProject["layoutOptions"]> = {}, band = true): ProductProject {
  const t = BOOK_TEMPLATES.find((x) => x.id === "book-meetings-with-god-daily")!;
  const p = projectFromTemplate(t, { sizeId: "8.5x11", bindingId: "", weekStart: 0, year: 2027 }, { startDate: "2026-12-27", endDate: "2027-01-31" });
  p.layoutOptions = { ...p.layoutOptions, ...over };
  if (band) p.decorativeTheme = { ...p.decorativeTheme, style: "solid", placement: "header-band" };
  return p;
}
const bandBottoms = (p: ProductProject) => {
  const doc = resolveDocument(p);
  const out = new Map<string, number>();
  doc.recipe.pages.forEach((pg, i) => {
    if (out.has(pg.layoutId)) return;
    const plan = planDecoration(contentGeometryFor(doc, pg, i), doc.background, doc.colors, compositionFor(doc, i));
    const r = plan?.pieces[0] && "rect" in plan.pieces[0] ? plan.pieces[0].rect : null;
    if (r) out.set(pg.layoutId, +(r.y + r.h).toFixed(4));
  });
  return out;
};

describe("header band: one depth on every page", () => {
  it("weekly, daily, calendar, Goals and Notes pages all get the same band", () => {
    const b = bandBottoms(planner());
    expect([...b.keys()]).toEqual(expect.arrayContaining(["planner-monthly", "weekly-plan-spread", "meeting-with-god-spread", "planner-daily", "notes-page", "guided-page"]));
    expect(new Set(b.values()).size).toBe(1);
    // The depth the weekly and daily pages already had: they don't change.
    const doc = resolveDocument(planner());
    const i = doc.recipe.pages.findIndex((p) => p.layoutId === "weekly-plan-spread");
    expect(b.get("weekly-plan-spread")).toBeCloseTo(compositionFor(doc, i).content!.y - compositionFor(doc, i).clearanceIn, 4);
  });
  it("still never covers content, and covers keep their own artwork", () => {
    const p = planner();
    const doc = resolveDocument(p);
    doc.recipe.pages.forEach((pg, i) => {
      const comp = compositionFor(doc, i);
      const plan = planDecoration(contentGeometryFor(doc, pg, i), doc.background, doc.colors, comp);
      if (comp.ownArtwork) return expect(plan).toBeNull();
      const r = plan?.pieces[0] && "rect" in plan.pieces[0] ? plan.pieces[0].rect : null;
      if (r && comp.content) expect(r.y + r.h).toBeLessThanOrEqual(comp.content.y - comp.clearanceIn + 1e-9);
    });
  });
  it("is derived, not saved: the project's own decoration settings are untouched", () => {
    const p = planner();
    resolveDocument(p);
    expect("headerBandBottomIn" in p.decorativeTheme).toBe(false);
    expect(resolveDocument(planner({}, false)).background.headerBandBottomIn).toBeUndefined();
    expect(resolveDocument(p).background.headerBandBottomIn).toBeGreaterThan(0);
  });
});

describe("Notes pages: the same title and rule as the other pages", () => {
  it("with Page title + Line under the title, Notes sits and rules exactly like Mission", () => {
    const doc = resolveDocument(planner({ writingTitle: { style: "pageTitle", rule: true } }));
    const at = (id: string) => solvePage(doc, doc.recipe.pages.findIndex((p) => p.layoutId === id)).nodes;
    const mission = at("guided-page"), notes = at("notes-page");
    const mt = mission.find((n) => n.type === "text" && n.role === "pageTitle")!, nt = notes.find((n) => n.id === "journal-heading")!;
    expect(nt.type === "text" && nt.text).toBe("Notes");
    expect(nt.type === "text" && nt.role).toBe("pageTitle");
    expect(nt.rect.y).toBeCloseTo(mt.rect.y, 6);
    const mr = mission.find((n) => n.type === "rule" && n.component === "PageHeader")!, nr = notes.find((n) => n.id === "journal-heading-rule")!;
    expect(nr.type === "rule" && [nr.y1, nr.color, nr.strokePt]).toEqual(mr.type === "rule" ? [mr.y1, mr.color, mr.strokePt] : []);
  });
});

// Pictures for review: SNAPSHOT_DIR=… writes the pages as HTML.
if (process.env.SNAPSHOT_DIR) {
  it("writes review pages", () => {
    const doc = resolveDocument(planner({ writingTitle: { style: "pageTitle", rule: true } }));
    for (const id of ["guided-page", "planner-monthly", "weekly-plan-spread", "notes-page"]) {
      const i = doc.recipe.pages.findIndex((p) => p.layoutId === id && (id !== "planner-monthly" || p.recipeItemId.length > 0));
      const html = renderToStaticMarkup(<PrintablePage geometry={geometryFor(doc, doc.recipe.pages[i])} solved={solvePage(doc, i)} colors={doc.colors} typography={doc.typography} decorative={doc.decorative} background={doc.background} spacing={doc.spacing} mode="print" />);
      writeFileSync(`${process.env.SNAPSHOT_DIR}/${id}.html`, html);
    }
  });
}
