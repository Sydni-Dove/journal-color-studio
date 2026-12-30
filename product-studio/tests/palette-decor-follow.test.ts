import { describe, expect, it } from "vitest";
import { arrangementsOf, findPalette, resolveColors } from "../src/presets/themes/palettes";
import { pickArrangement, pickPalette } from "../src/engines/document/lookColors";
import type { ProductProject } from "../src/types/project";

const sig = findPalette("dove-signature").colors;

describe("page decorations follow the chosen palette", () => {
  it("projects saved before keep their decoration colors exactly", () => {
    // Her saved planner: Dove Signature, arrangement 2 (index 1), no decor flag → burgundy banners stay.
    const c = resolveColors("dove-signature", {}, { arrangement: 1 });
    expect(c.decorBase).toBe(sig.decorBase);
    expect(c.patternInk).toBe(sig.patternInk);
    expect(c.border).toBe(sig.border);
  });

  it("with decor: follow, banners and patterns take the arrangement's title color", () => {
    const n = arrangementsOf(sig).length;
    expect(n).toBeGreaterThan(1);
    for (let i = 0; i < n; i++) {
      const c = resolveColors("dove-signature", {}, { arrangement: i, decor: "follow" });
      expect(c.decorBase).toBe(c.primary);
      expect(c.patternInk).toBe(c.primary);
      expect(c.border).toBe(c.primary);
    }
  });

  it("the first arrangement (as designed) is unchanged by follow", () => {
    for (const id of ["dove-signature", "dove-blush", "dove-coral", "dove-charcoal", "variant-sage"]) {
      expect(resolveColors(id, {}, { decor: "follow" })).toEqual(resolveColors(id, {}, {}));
    }
  });

  it("a palette whose decoration color is its own (not the title color) keeps it", () => {
    const pal = findPalette("jcs-your-canva-cover");
    expect(pal.id).toBe("jcs-your-canva-cover");
    expect(pal.colors.decorBase.toLowerCase()).not.toBe(pal.colors.primary.toLowerCase());
    const c = resolveColors(pal.id, {}, { arrangement: 1, decor: "follow" });
    expect(c.decorBase).toBe(pal.colors.decorBase);
  });

  it("hand-set colors still win", () => {
    const c = resolveColors("dove-signature", { decorBase: "#123456" }, { arrangement: 1, decor: "follow" });
    expect(c.decorBase).toBe("#123456");
  });

  it("picking a palette or an arrangement turns follow on", () => {
    const p = { colors: { paletteId: "dove-signature", overrides: {}, arrangement: 1 }, variants: [], activeVariantId: null } as unknown as ProductProject;
    expect(pickPalette(p, "dove-coral").colors.decor).toBe("follow");
    expect(pickArrangement(p, 2).colors.decor).toBe("follow");
  });
});
