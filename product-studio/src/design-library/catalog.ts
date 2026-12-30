/**
 * CURATED DESIGN LIBRARY — what the editor offers, grouped the way a designer
 * thinks about it. The raw snapshot (library.ts) is never listed file by file.
 *
 *   BACKGROUND / SURFACE   Marble · Watercolor (Abstract) · Stripes · Animal print · Solid
 *   DECORATIVE ELEMENTS    Floral · Line art
 *
 * A background is a surface the page is printed on (full background, header /
 * footer band, edge strip, margin frame). An element is a piece of artwork
 * placed against the page's structure (title rule, corner, edge, footer).
 */
import type { DecorativeStyle, DecorativeTheme } from "../types/theme";
import { isLeopard } from "./library";
import type { ColorToken } from "../types/tokens";
import { findAsset } from "./library";

export type CatalogDesign = { value: string; label: string; hint: string; style: DecorativeStyle; assetId?: string };
export type CatalogGroup = { id: string; label: string; designs: CatalogDesign[] };

const asset = (assetId: string, hint: string, label?: string): CatalogDesign => {
  const a = findAsset(assetId)!;
  return { value: assetId, label: label ?? a.label, hint, style: a.type, assetId };
};

export const BACKGROUND_GROUPS: CatalogGroup[] = [
  { id: "none", label: "None", designs: [{ value: "none", label: "None", hint: "Plain paper", style: "none" }] },
  {
    id: "marble",
    label: "Marble",
    designs: [
      asset("jcs-marble-rose", "Pink stone, gold seams", "Rose kintsugi"),
      asset("jcs-marble-burgundy", "Wine + cream, gold seams", "Burgundy + blush"),
      asset("jcs-marble-ember", "Black stone, glowing veins", "Black ember"),
      asset("jcs-marble-peach", "Coral + champagne, gold seams", "Peach kintsugi"),
      asset("jcs-marble-boldgold", "Flat stone, metallic veins", "Bold gold"),
      asset("jcs-marble-goldleaf", "Sweeping leaf veins", "Gold leaf"),
      asset("jcs-marble-veined", "Textured stone + cream", "Veined"),
      asset("jcs-marble-white", "Soft grey veining", "White"),
    ],
  },
  { id: "watercolor", label: "Watercolor", designs: [asset("jcs-watercolor-abstract", "Burgundy, blush + gold — your Canva page 64 art")] },
  {
    id: "stripes",
    label: "Stripes",
    designs: [asset("jcs-pattern-cabana", "Wide two-tone stripes", "Cabana"), asset("jcs-pattern-pinstripe", "Woven fabric stripes"), asset("jcs-pattern-bias", "Diagonal fabric stripes")],
  },
  {
    id: "animal",
    label: "Animal print",
    designs: [
      asset("dove-pattern-leopard-classic", "Rosettes in your palette", "Leopard"),
      asset("dove-pattern-leopard-large", "Bigger rosettes, fewer of them", "Leopard, large"),
      asset("dove-pattern-leopard-small", "Smaller rosettes, more of them", "Leopard, small"),
      asset("dove-pattern-cheetah", "Your Canva cheetah print: as designed or tinted", "Your cheetah print"),
    ],
  },
  { id: "solid", label: "Solid", designs: [{ value: "solid", label: "Solid color", hint: "One palette color", style: "solid" }] },
];

export const ELEMENT_GROUPS: CatalogGroup[] = [
  { id: "none", label: "None", designs: [{ value: "none", label: "None", hint: "No artwork", style: "none" }] },
  {
    id: "floral",
    label: "Floral",
    designs: [
      asset("jcs-floral-sprig", "Sits across the line under the title", "Header sprigs"),
      asset("jcs-floral-bouquet", "Beside the title, along an edge, or at the bottom", "Bouquet"),
      asset("jcs-floral-corner", "For the corners", "Corner bouquet"),
    ],
  },
  {
    id: "line-art",
    label: "Line art",
    designs: [
      asset("jcs-accent-waves", "Top, bottom or side edge"),
      asset("jcs-accent-topo", "Top, bottom or side edge"),
      asset("jcs-accent-arcs", "Corners or side edge"),
      asset("jcs-accent-ribbon", "Corners or side edge"),
      asset("jcs-accent-dots", "Bands, frames or corners"),
      asset("jcs-accent-stripes", "Bands, frames or corners", "Stripe band"),
    ],
  },
];

export const designValue = (t: Pick<DecorativeTheme, "style" | "assetId">) => (t.assetId && t.style !== "solid" && t.style !== "none" ? t.assetId : t.style);
export const findDesign = (groups: CatalogGroup[], value: string) => groups.flatMap((g) => g.designs).find((d) => d.value === value);
export const groupOf = (groups: CatalogGroup[], value: string) => groups.find((g) => g.designs.some((d) => d.value === value)) ?? groups[0];

/** Default color roles of a design family (the roles its artwork is recolored onto). */
export function defaultRoles(style: DecorativeStyle, assetId?: string): Pick<DecorativeTheme, "colorA" | "colorB" | "colorC"> {
  const r = (colorA: ColorToken, colorB: ColorToken, colorC: ColorToken) => ({ colorA, colorB, colorC });
  if (style === "pattern" && isLeopard(assetId)) return { ...LEOPARD_LOOKS.color };
  if (style === "pattern") return r("patternGround", "patternInk", "decorHighlight");
  if (style === "accent") return r("decorBase", "lineArt", "decorHighlight");
  return r("decorBase", "decorativeAccent", "decorHighlight");
}

/** The leopard's three looks (Sydni's examples): roles A = background, B = rings + spots, C = fill. */
export const LEOPARD_LOOKS = {
  color: { colorA: "background", colorB: "text", colorC: "primary" },
  mono: { colorA: "background", colorB: "text", colorC: "background" },
  tonal: { colorA: "background", colorB: "primary", colorC: "decorHighlight" },
} as const satisfies Record<string, Pick<DecorativeTheme, "colorA" | "colorB" | "colorC">>;
export type LeopardLook = keyof typeof LEOPARD_LOOKS;
export const leopardLook = (t: Pick<DecorativeTheme, "colorA" | "colorB" | "colorC">): LeopardLook | undefined =>
  (Object.keys(LEOPARD_LOOKS) as LeopardLook[]).find((k) => LEOPARD_LOOKS[k].colorA === t.colorA && LEOPARD_LOOKS[k].colorB === t.colorB && LEOPARD_LOOKS[k].colorC === t.colorC);
