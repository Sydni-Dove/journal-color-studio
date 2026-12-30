/**
 * SAVED LOOKS AND PALETTES. A saved look (a "design option", ProductProject.variants) keeps its own
 * colors as overrides, and those win over the Original design's palette (applyVariant in resolve.ts).
 * A look saved from the editor stores every color of its palette, so picking a palette for the Original
 * design while a look is showing appeared to do nothing.
 *
 * These helpers let the editor apply a palette, an arrangement or the paper choice to the look being shown:
 * they rewrite only that look's `overrides.colors` (the same shape saved projects already use). The Original
 * design and the other looks are never touched, and no look is ever deleted.
 */
import { arrangementsOf, findPalette, PALETTES, resolveColors, WHITE_PAPER, type ColorLook } from "../../presets/themes/palettes";
import type { ProductProject, ProductVariant } from "../../types/project";
import type { ColorTokens } from "../../types/tokens";

/** The saved look being shown, if any. */
export function activeLook(p: ProductProject): ProductVariant | null {
  return p.variants.find((v) => v.id === p.activeVariantId) ?? null;
}

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/**
 * A palette's full colors, ready to store as a look's color overrides. The derived print golds are left out
 * so they keep following the line-art color, as they do for the Original design.
 */
export function paletteColorsForLook(paletteId: string, look: ColorLook = {}): Partial<ColorTokens> {
  const { goldInk: _g, goldPaper: _p, ...rest } = resolveColors(paletteId, {}, look);
  return rest;
}

/**
 * Which palette a look's colors came from: the palette (and arrangement) whose title, accent and line-art
 * colors match the look's. Falls back to the Original design's palette when the look was hand-tuned.
 */
export function lookPalette(p: ProductProject, v: ProductVariant | null = activeLook(p)): { paletteId: string; arrangement: number; paper: "palette" | "white"; matched: boolean } {
  const fallback = { paletteId: p.colors.paletteId, arrangement: p.colors.arrangement ?? 0, paper: p.colors.paper === "white" ? ("white" as const) : ("palette" as const), matched: false };
  const c = v?.overrides.colors;
  if (!v || !c || !c.primary) return { ...fallback, matched: !v };
  const paper = same(c.background, WHITE_PAPER) ? ("white" as const) : ("palette" as const);
  // The Original design's palette first: a look made from it matches it before any look-alike palette.
  const order = [findPalette(p.colors.paletteId), ...PALETTES.filter((x) => x.id !== p.colors.paletteId)];
  for (const pal of order) {
    if (paper === "palette" && c.background && !same(pal.colors.background, c.background)) continue;
    const opts = arrangementsOf(pal.colors, paper === "white" ? WHITE_PAPER : pal.colors.background);
    const i = opts.findIndex((o) => same(o.primary, c.primary) && same(o.accent, c.accent ?? o.accent) && same(o.decorativeAccent, c.decorativeAccent ?? o.decorativeAccent));
    if (i >= 0) return { paletteId: pal.id, arrangement: i, paper, matched: true };
  }
  return { ...fallback, paper };
}

function setLookColors(p: ProductProject, colors: Partial<ColorTokens>): ProductProject {
  return {
    ...p,
    variants: p.variants.map((v) => (v.id === p.activeVariantId ? { ...v, overrides: { ...v.overrides, colors } } : v)),
  };
}

/** Where a palette pick goes while a saved look is showing. */
export type PaletteTarget = "look" | "original";

/**
 * Pick a palette. With no saved look showing, it sets the Original design's palette (as before).
 * With a look showing:
 *   "look"      the look's colors become the new palette's (its color edits are replaced); the Original design is unchanged
 *   "original"  the Original design's palette changes, and the editor switches to showing the Original design so the change is visible
 */
export function pickPalette(p: ProductProject, paletteId: string, target: PaletteTarget = "look"): ProductProject {
  const look = activeLook(p);
  if (!look || target === "original") {
    return { ...p, ...(look ? { activeVariantId: null } : {}), colors: { paletteId, overrides: {}, decor: "follow", ...(p.colors.paper === "white" ? { paper: "white" as const } : {}) } };
  }
  const { paper } = lookPalette(p, look);
  return setLookColors(p, paletteColorsForLook(paletteId, { paper, decor: "follow" }));
}

/** Choose an arrangement of the shown look's palette (the Original design's when no look is showing). */
export function pickArrangement(p: ProductProject, arrangement: number): ProductProject {
  const look = activeLook(p);
  if (!look) return { ...p, colors: { ...p.colors, overrides: {}, arrangement: arrangement || undefined, decor: "follow" } };
  const { paletteId, paper } = lookPalette(p, look);
  return setLookColors(p, paletteColorsForLook(paletteId, { paper, arrangement, decor: "follow" }));
}

/** The paper: the palette's own paper color or white, for the shown look (or the Original design). */
export function pickPaper(p: ProductProject, paper: "palette" | "white"): ProductProject {
  const look = activeLook(p);
  if (!look) return { ...p, colors: { ...p.colors, paper: paper === "white" ? "white" : undefined, arrangement: undefined, decor: "follow" } };
  const { paletteId } = lookPalette(p, look);
  return setLookColors(p, paletteColorsForLook(paletteId, { paper, decor: "follow" }));
}

/** Undo the shown look's color fine-tuning: back to its palette's colors (the Original design's overrides cleared when no look is showing). */
export function resetLookColors(p: ProductProject): ProductProject {
  const look = activeLook(p);
  if (!look) return { ...p, colors: { ...p.colors, overrides: {} } };
  const { paletteId, arrangement, paper } = lookPalette(p, look);
  return setLookColors(p, paletteColorsForLook(paletteId, { paper, arrangement }));
}
