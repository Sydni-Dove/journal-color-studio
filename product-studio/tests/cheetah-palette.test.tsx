/**
 * The cheetah print in the palette (Sydni, 2026-12-30: "Recolor the print" / "and add insides"):
 *   inside pages   Background → Animal print → Cheetah, a three-tone sheet of her own spots, recolored
 *   cover circles  Neutral Cheetah Luxe's cheetah circles: As designed (default) or My palette
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BACKGROUND_GROUPS } from "../src/design-library/catalog";
import { findAsset } from "../src/design-library/library";
import { compositionFor, geometryFor, resolveDocument, solvePage } from "../src/engines/document/resolve";
import { PrintablePage } from "../src/primitives/PrintablePage";
import { cheetahTones } from "../src/primitives/nodes";
import { neutralLuxeDividers } from "../src/presets/bookRecipes";
import { createProject } from "../src/presets/products/projectFactory";
import { resolveColors } from "../src/presets/themes/palettes";
import { TEST_PRODUCTS } from "../src/presets/products/testProducts";
import { planDecoration } from "../src/themes/decorationPlan";
import { cheetahRim, leopardTones, paintTonePixels, tintedCheetah } from "../src/themes/recolorMath";
import { LEOPARD_LOOKS, defaultRoles, leopardLook } from "../src/design-library/catalog";
import { LEOPARD_PALETTE_ART } from "../src/design-library/leopardPaletteArt";
import { readFileSync } from "node:fs";
import type { ProductProject } from "../src/types/project";
import type { CoverDividerSettings } from "../src/types/recipe";

describe("cheetah print for inside pages", () => {
  it("Animal print offers the three leopards Sydni chose and her own cheetah print", () => {
    const g = BACKGROUND_GROUPS.find((x) => x.id === "animal")!;
    expect(g.designs.map((d) => d.assetId)).toEqual(["dove-pattern-leopard-classic", "dove-pattern-leopard-large", "dove-pattern-leopard-small", "dove-pattern-cheetah"]);
    expect(findAsset("dove-pattern-cheetah")).toMatchObject({ type: "pattern", tones: 3, fixed: { ground: "#D9A877" } });
    for (const id of ["classic", "large", "small"]) expect(findAsset(`dove-pattern-leopard-${id}`)).toMatchObject({ type: "pattern", tones: 3, leopard: true, size: { w: 1856, h: 2560 } });
  });
  it("leopard looks: black + color (default), black + white, tonal", () => {
    expect(defaultRoles("pattern", "dove-pattern-leopard-large")).toEqual(LEOPARD_LOOKS.color);
    expect(defaultRoles("pattern", "jcs-pattern-cabana")).toMatchObject({ colorA: "patternGround" });
    expect(leopardLook({ colorA: "background", colorB: "text", colorC: "background" })).toBe("mono");
    expect(leopardLook({ colorA: "background", colorB: "primary", colorC: "decorHighlight" })).toBe("tonal");
  });
  it("leopard rings go near-black; a dark fill is softened so it reads against them", () => {
    const t = leopardTones("#FDFDFD", "#1B1717", "#630000");
    expect(t.ring).not.toBe("#1B1717");
    expect(parseInt(t.ring.slice(1, 3), 16)).toBeLessThan(0x1b);
    expect(leopardTones("#FFFFFF", "#111111", "#F48FB1").fill).toBe("#F48FB1");
  });
  it("tinted cheetah: a light tint of the title color, deep rims, near-black spots", () => {
    const t = tintedCheetah("#D96248");
    expect(parseInt(t.ground.slice(1, 3), 16)).toBeGreaterThan(0xd9);
    expect(parseInt(t.ink.slice(1, 3), 16)).toBeLessThan(0x40);
  });
  it("the cover leopard art is the small sheet's top-left 640 px square", () => {
    expect(LEOPARD_PALETTE_ART.startsWith("data:image/png;base64,")).toBe(true);
    expect(readFileSync("src/design-library/assets/pattern-leopard-small.png").length).toBeGreaterThan(100_000);
  });
  it("a leopard header band is a cover-fitted raster in the leopard's roles", () => {
    const p = TEST_PRODUCTS[2].build();
    p.backgroundTheme = { style: "pattern", assetId: "dove-pattern-leopard-classic", placement: "header-band", scale: 1, opacity: 1, ...LEOPARD_LOOKS.color };
    const doc = resolveDocument(p);
    const piece = planDecoration(geometryFor(doc, doc.recipe.pages[0]), doc.background, doc.colors, compositionFor(doc, 0))!.pieces[0];
    expect(piece.kind === "raster" && piece.request.roles).toMatchObject({ base: doc.colors.background, vein: doc.colors.text, highlight: doc.colors.primary });
  });
  it("your cheetah print: As designed by default, Tinted when chosen", () => {
    const p = TEST_PRODUCTS[2].build();
    const req = (artColors?: "palette") => {
      p.backgroundTheme = { style: "pattern", assetId: "dove-pattern-cheetah", placement: "header-band", scale: 1, opacity: 1, colorA: "patternGround", colorB: "patternInk", colorC: "decorHighlight", ...(artColors ? { artColors } : {}) };
      const doc = resolveDocument(p);
      const piece = planDecoration(geometryFor(doc, doc.recipe.pages[0]), doc.background, doc.colors, compositionFor(doc, 0))!.pieces[0];
      return piece.kind === "raster" ? piece.request : null;
    };
    expect(req()?.tint).toBeUndefined();
    expect(req("palette")?.tint).toBe(true);
  });
  it("a cheetah header band is a cover-fitted raster in the palette's roles", () => {
    const p = TEST_PRODUCTS[2].build();
    p.backgroundTheme = { style: "pattern", assetId: "dove-pattern-cheetah", placement: "header-band", scale: 1, opacity: 1, colorA: "patternGround", colorB: "patternInk", colorC: "decorHighlight" };
    const doc = resolveDocument(p);
    const plan = planDecoration(geometryFor(doc, doc.recipe.pages[0]), doc.background, doc.colors, compositionFor(doc, 0))!;
    const piece = plan.pieces[0];
    expect(piece.kind === "raster" && piece.request.assetId).toBe("dove-pattern-cheetah");
    expect(piece.kind === "raster" && piece.request.fit).toBe("cover");
    expect(piece.kind === "raster" && piece.request.roles.base).toBe(doc.colors.patternGround);
    expect(piece.kind === "raster" && piece.request.roles.vein).toBe(doc.colors.patternInk);
  });
  it("paints ground → rim → spot from the sheet's grey levels", () => {
    const d = new Uint8ClampedArray([0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255]);
    paintTonePixels(d, "#FFFFFF", "#FF0000", "#000000");
    expect([...d.slice(0, 3)]).toEqual([255, 255, 255]);
    expect(d[4]).toBeGreaterThan(250); expect(d[5]).toBeLessThan(5); // rim (128 sits just past the middle)
    expect([...d.slice(8, 11)]).toEqual([0, 0, 0]);
  });
  it("rims take the palette's title color, and stay visible when the title color is the spot color", () => {
    expect(cheetahRim("#d39a6e", "#22140f", "#c5674a")).toBe("#c5674a");
    const rim = cheetahRim("#FDFDFD", "#1B1717", "#1B1717");
    expect(rim).not.toBe("#1B1717");
    expect(rim).not.toBe("#FDFDFD");
  });
});

describe("cheetah circles on Neutral Cheetah Luxe covers", () => {
  const book = (cheetah?: CoverDividerSettings["cheetahColors"], arrangement = 1): ProductProject => {
    const p = createProject("planner", {
      name: "Cheetah book", colors: { paletteId: "neutral-cheetah-luxe", overrides: {}, decor: "follow", arrangement },
      recipe: { items: [], ordering: "sequential", structure: neutralLuxeDividers() },
    });
    const set = (n: any): any => (n.module === "cover-page" || n.module === "divider-page" ? { ...n, cover: { ...(n.cover ?? {}), ...(cheetah ? { cheetahColors: cheetah } : {}) } } : n.children ? { ...n, children: n.children.map(set) } : n);
    p.recipe.structure = p.recipe.structure!.map(set);
    return p;
  };
  const cover = (p: ProductProject) => {
    const doc = resolveDocument(p);
    const i = doc.recipe.pages.findIndex((x) => x.layoutId === "cover-page");
    const solved = solvePage(doc, i);
    const html = renderToStaticMarkup(<PrintablePage geometry={geometryFor(doc, doc.recipe.pages[i])} solved={solved} colors={doc.colors} typography={doc.typography} decorative={doc.decorative} background={doc.background} spacing={doc.spacing} mode="print" />);
    return { doc, solved, html };
  };
  it("default: Sydni's print as designed (no palette cheetah drawn)", () => {
    const { solved, html } = cover(book());
    const leopards = solved.nodes.filter((n) => n.type === "circle" && n.leopard);
    expect(leopards.length).toBeGreaterThan(0);
    expect(leopards.every((n) => n.type === "circle" && !n.leopardPalette)).toBe(true);
    expect(html).not.toMatch(/-p-ring-m/);
  });
  it("My palette: the circles are painted in the palette's ground, rim and spot colors", () => {
    const { doc, solved, html } = cover(book("palette"));
    expect(solved.nodes.filter((n) => n.type === "circle" && n.leopard).every((n) => n.type === "circle" && n.leopardPalette)).toBe(true);
    const t = cheetahTones(doc.colors);
    expect(t.ground).toBe(resolveColors("neutral-cheetah-luxe", {}, { decor: "follow", arrangement: 1 }).decorHighlight);
    expect(t.fill).toBe(doc.colors.primary);
    for (const c of [t.ground, t.fill, t.ring]) expect(html).toContain(`fill="${c}"`);
    expect(html).toMatch(/-p-fill-m/);
    expect(html).toMatch(/-p-ring-m/);
  });
});
