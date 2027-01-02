/**
 * Editor simplification (Sydni, Dec 11: "I don't know where things are and it's not intuitive"):
 *   - three tabs, every former area still reachable, the cover and its artwork in one area
 *   - a palette picked while a saved look is showing changes what the preview shows
 *   - the save status says exactly where and when the work was saved
 *   - saved projects keep their exact shape (nothing in the stored JSON changes by opening or by these helpers)
 * Checked on a Mini Planner: a Planner + Journal book on Franklin Compact, with undated daily pages.
 */
import { describe, expect, it } from "vitest";
import { AREAS, TABS, tabOfArea } from "../src/components/editor/Areas";
import { clockTime, describeSave } from "../src/components/editor/saveStatus";
import { activeLook, lookPalette, paletteColorsForLook, pickArrangement, pickPalette, pickPaper, resetLookColors } from "../src/engines/document/lookColors";
import { resolveDocument } from "../src/engines/document/resolve";
import { addDaily } from "../src/engines/recipe/pageBuilder";
import { addVariantFromCurrent } from "../src/persistence/projectStore";
import { withCovers } from "../src/presets/bookRecipes";
import { createProject } from "../src/presets/products/projectFactory";
import { arrangementsOf, findPalette, PALETTES, resolveColors } from "../src/presets/themes/palettes";
import type { ProductProject } from "../src/types/project";

/** Sydni's Mini Planner: a book with a front and end cover and undated daily pages, Franklin Compact. */
export function miniPlanner(): ProductProject {
  return createProject("planner", {
    name: "Mini Planner QA",
    dimensions: { sizePresetId: "franklin-compact", orientation: "portrait" },
    production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true },
    calendar: { startDate: "2027-01-01", endDate: "2027-12-31", weekStart: 1, sixRowMonths: true, undated: { unit: "day", count: 3 } },
    recipe: { items: [], ordering: "chronological", structure: withCovers(addDaily([])) },
  } as never);
}

/** A saved look made the way the editor makes one ("Save current look as a design option"). */
function withLook(p: ProductProject): ProductProject {
  return addVariantFromCurrent(p, "Sage", { ...findPalette(p.colors.paletteId).colors, ...p.colors.overrides });
}

const other = (p: ProductProject) => PALETTES.find((x) => x.id !== p.colors.paletteId && x.colors.primary.toLowerCase() !== findPalette(p.colors.paletteId).colors.primary.toLowerCase())!;

describe("tabs and areas", () => {
  it("every area is in exactly one tab, and the tabs are Pages, Content, Design, Assets and Check", () => {
    expect(TABS.map((t) => t.title)).toEqual(["Pages", "Content", "Design", "Assets", "Check"]);
    const all = TABS.flatMap((t) => t.areas);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(AREAS.map((a) => a.id).sort());
    for (const a of AREAS) expect(TABS.find((t) => t.id === tabOfArea(a.id))!.areas).toContain(a.id);
  });
  it("Design: one palette, then Interior (fonts, background, decorations) and Cover; own artwork under Assets", () => {
    expect(TABS.find((t) => t.id === "design")!.areas).toEqual(["style", "interior", "artwork"]);
    expect(AREAS.find((a) => a.id === "artwork")!.title).toBe("Cover");
    expect(AREAS.find((a) => a.id === "interior")!.title).toBe("Interior");
    expect(tabOfArea("assets")).toBe("assets");
  });
  it("the Mini Planner resolves with a front cover, an end cover and undated daily pages", () => {
    const doc = resolveDocument(miniPlanner());
    expect(doc.trim.widthIn).toBeCloseTo(4.25, 2);
    const types = doc.recipe.pages.map((p) => p.module?.type);
    expect(types).toContain("cover-page");
    expect(types).toContain("back-cover");
    expect(doc.recipe.pages.some((p) => p.layoutId === "planner-daily")).toBe(true);
  });
});

describe("palette with a saved look showing", () => {
  it("before the fix: the base palette changed but the look's stored colors still won (the reported bug)", () => {
    const p = withLook(miniPlanner());
    const before = resolveDocument(p).colors.primary;
    // What the editor used to do: change only the Original design's palette.
    const old = { ...p, colors: { paletteId: other(p).id, overrides: {} } };
    expect(resolveDocument(old).colors.primary).toBe(before);
  });

  it("applied to the look: the preview changes, the Original design and the stored shape do not", () => {
    const p = withLook(miniPlanner());
    const to = other(p);
    const next = pickPalette(p, to.id, "look");
    expect(resolveDocument(next).colors.primary.toLowerCase()).toBe(resolveColors(to.id).primary.toLowerCase());
    expect(next.colors).toEqual(p.colors);
    expect(next.activeVariantId).toBe(p.activeVariantId);
    expect(next.variants).toHaveLength(1);
    expect(Object.keys(next.variants[0])).toEqual(Object.keys(p.variants[0]));
    expect(Object.keys(next.variants[0].overrides).sort()).toEqual(Object.keys(p.variants[0].overrides).sort());
    // The look now reads as the new palette.
    expect(lookPalette(next).paletteId).toBe(to.id);
    // Print golds stay derived, never stored.
    expect(next.variants[0].overrides.colors).not.toHaveProperty("goldInk");
  });

  it("applied to the Original design: its palette changes and the preview switches to it; the look keeps its colors", () => {
    const p = withLook(miniPlanner());
    const to = other(p);
    const next = pickPalette(p, to.id, "original");
    expect(next.colors.paletteId).toBe(to.id);
    expect(next.activeVariantId).toBeNull();
    expect(next.variants).toEqual(p.variants);
    expect(resolveDocument(next).colors.primary.toLowerCase()).toBe(resolveColors(to.id).primary.toLowerCase());
  });

  it("with no look showing, a palette pick is exactly what it was", () => {
    const p = miniPlanner();
    const next = pickPalette(p, other(p).id);
    expect(next.colors).toEqual({ paletteId: other(p).id, overrides: {}, decor: "follow" });
    expect(next.variants).toEqual([]);
  });

  it("arrangement, paper and reset follow the look being shown", () => {
    const p = withLook(miniPlanner());
    const pal = findPalette(lookPalette(p).paletteId);
    const n = arrangementsOf(pal.colors).length;
    if (n > 1) {
      const a = pickArrangement(p, 1);
      expect(resolveDocument(a).colors.primary).toBe(arrangementsOf(pal.colors)[1].primary);
      expect(lookPalette(a).arrangement).toBe(1);
      expect(a.colors).toEqual(p.colors);
    }
    const w = pickPaper(p, "white");
    expect(resolveDocument(w).colors.background.toUpperCase()).toBe("#FFFFFF");
    expect(w.colors).toEqual(p.colors);
    const tuned = { ...w, variants: w.variants.map((v) => ({ ...v, overrides: { ...v.overrides, colors: { ...v.overrides.colors, primary: "#123456" } } })) };
    const reset = resetLookColors(tuned);
    expect(reset.variants[0].overrides.colors).toEqual(paletteColorsForLook(pal.id, { paper: "white" }));
  });

  it("never deletes a look, and leaves other looks alone", () => {
    let p = withLook(miniPlanner());
    p = addVariantFromCurrent(p, "Charcoal", { ...findPalette(p.colors.paletteId).colors });
    const first = p.variants[0];
    const next = pickPalette(p, other(p).id, "look");
    expect(next.variants).toHaveLength(2);
    expect(next.variants[0]).toEqual(first);
    expect(activeLook(next)!.name).toBe("Charcoal");
  });
});

describe("save status", () => {
  const at = new Date(2026, 11, 11, 14, 41);
  it("says where and when", () => {
    expect(clockTime(at)).toBe("2:41 pm");
    expect(describeSave({ local: "saving", cloud: "saved" }).text).toBe("Saving…");
    expect(describeSave({ local: "saved", cloud: "saved", cloudAt: at }).text).toBe("Saved online 2:41 pm");
    expect(describeSave({ local: "saved", cloud: "signed-out", localAt: at }).text).toBe("Saved on this device 2:41 pm");
    expect(describeSave({ local: "saved", cloud: "syncing" }).text).toBe("Saved on this device. Saving online…");
    const off = describeSave({ local: "saved", cloud: "offline", localAt: at });
    expect(off.text).toBe("Not saved online: offline. Retrying when you're back online.");
    expect(off.canRetry).toBe(true);
    expect(describeSave({ local: "saved", cloud: "error" }).canRetry).toBe(true);
    expect(describeSave({ local: "error", cloud: "saved" }).tone).toBe("error");
  });
  it("is written in plain words: no em dashes", () => {
    for (const local of ["saved", "saving", "error"] as const)
      for (const cloud of ["signed-out", "syncing", "saved", "offline", "error"] as const) {
        const s = describeSave({ local, cloud, localAt: at, cloudAt: at });
        expect(s.text + s.detail).not.toMatch(/—/);
      }
  });
});

describe("saved projects are unchanged", () => {
  it("resolving a project and opening the editor helpers never write to it", () => {
    const p = withLook(miniPlanner());
    const json = JSON.stringify(p);
    resolveDocument(p);
    lookPalette(p);
    activeLook(p);
    expect(JSON.stringify(p)).toBe(json);
  });
});
