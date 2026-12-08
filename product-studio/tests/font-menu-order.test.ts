/** Every font menu lists fonts by kind (Serif, Sans Serif, Script, Handwritten, Display), alphabetical in each (Dec 8). */
import { describe, expect, it } from "vitest";
import { FONT_CATALOG, fontGroups } from "../src/presets/typography/typography";
import { fontOptions } from "../src/components/editor/PromptEditor";

describe("font menus", () => {
  it("are grouped by kind in a fixed order, alphabetical in each, with every catalogue font once", () => {
    const groups = fontGroups();
    expect(groups.map((g) => g.heading)).toEqual([
      "Serif — classic, professional",
      "Sans Serif — clean, modern",
      "Script — flowing, elegant cursive",
      "Handwritten — casual, playful",
      "Display — bold titles, decorative",
    ]);
    for (const g of groups) {
      const names = g.fonts.map((f) => f.family);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })));
    }
    expect(groups.flatMap((g) => g.fonts).length).toBe(FONT_CATALOG.length);
    expect(groups[2].fonts[0].family).toBe("Alex Brush");
  });

  it("only the kinds asked for", () => {
    expect(fontGroups(["serif", "display"]).map((g) => g.category)).toEqual(["serif", "display"]);
  });

  it("per-heading font menus use the same groups", () => {
    const o = fontOptions("Same as Style");
    expect(o[0]).toEqual({ value: "", label: "Same as Style" });
    expect([...new Set(o.slice(1).map((x) => (x as { group?: string }).group))]).toEqual(fontGroups().map((g) => g.heading));
  });
});
