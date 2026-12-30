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
import { cheetahRim, paintTonePixels } from "../src/themes/recolorMath";
import type { ProductProject } from "../src/types/project";
import type { CoverDividerSettings } from "../src/types/recipe";

describe("cheetah print for inside pages", () => {
  it("is offered as a background design (Animal print → Cheetah), as a three-tone pattern", () => {
    const g = BACKGROUND_GROUPS.find((x) => x.id === "animal")!;
    expect(g.designs.map((d) => d.assetId)).toEqual(["dove-pattern-cheetah"]);
    expect(findAsset("dove-pattern-cheetah")).toMatchObject({ type: "pattern", tones: 3, size: { w: 1856, h: 2560 } });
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
    expect(html).not.toMatch(/-p-rim-m/);
  });
  it("My palette: the circles are painted in the palette's ground, rim and spot colors", () => {
    const { doc, solved, html } = cover(book("palette"));
    expect(solved.nodes.filter((n) => n.type === "circle" && n.leopard).every((n) => n.type === "circle" && n.leopardPalette)).toBe(true);
    const t = cheetahTones(doc.colors);
    expect(t).toEqual({ ground: resolveColors("neutral-cheetah-luxe", {}, { decor: "follow", arrangement: 1 }).patternGround, spot: doc.colors.patternInk, rim: doc.colors.primary });
    for (const c of [t.ground, t.rim, t.spot]) expect(html).toContain(`fill="${c}"`);
    expect(html).toMatch(/-p-rim-m/);
    expect(html).toMatch(/-p-spot-m/);
  });
});
