/**
 * The Feeler Journal theme: with none, the pages are drawn exactly as designed; a theme sets only the variables it names.
 * (Both Product Studio and Journal Color Studio draw the pages from this one renderer.)
 */
import { describe, expect, it } from "vitest";
import { FEELER_COLOR_ROLES, FEELER_DESIGNED, FEELER_DESIGNED_LINE_OPACITY, isDesigned, themeStyle } from "../src/presets/feelerJournal/theme";

describe("Feeler theme", () => {
  it("no theme and an empty theme change nothing", () => {
    expect(themeStyle(null)).toEqual({});
    expect(themeStyle(undefined)).toEqual({});
    expect(themeStyle({})).toEqual({});
    expect(isDesigned(null)).toBe(true);
    expect(isDesigned({ colors: {} })).toBe(true);
  });

  it("each color role sets its own variable, and only that one", () => {
    for (const r of FEELER_COLOR_ROLES.filter((x) => x.key !== "line")) {
      const s = themeStyle({ colors: { [r.key]: "#123456" } }) as Record<string, string>;
      expect(Object.keys(s), r.key).toEqual([r.css]);
      expect(s[r.css]).toBe("#123456");
    }
  });

  it("the roles cover what a maker can change: titles, headings, ribbons and their text, gold, body, prompts, lines, boxes, tracker header and rows, page", () => {
    expect(FEELER_COLOR_ROLES.map((r) => r.key)).toEqual(["title", "heading", "ribbon", "ribbonText", "gold", "body", "prompt", "line", "wash", "thead", "theadText", "rowAlt", "page"]);
    expect(new Set(FEELER_COLOR_ROLES.map((r) => r.css)).size).toBe(FEELER_COLOR_ROLES.length);
  });

  it("writing line color and strength set the line, table line and dot variables together", () => {
    const s = themeStyle({ colors: { line: "#336699" }, lineOpacity: 0.8 }) as Record<string, string>;
    expect(s["--line"]).toBe("rgba(51, 102, 153, 0.8)");
    expect(s["--cell-line"]).toBe("rgba(51, 102, 153, 0.248)");
    expect(s["--dot"]).toBe("rgba(51, 102, 153, 0.976)");
    // Strength alone keeps the designed line color.
    expect((themeStyle({ lineOpacity: 0.2 }) as Record<string, string>)["--line"]).toBe("rgba(59, 41, 42, 0.2)");
    // The designed strength with no color change is the designed look.
    expect((themeStyle({ lineOpacity: FEELER_DESIGNED_LINE_OPACITY }) as Record<string, string>)["--line"]).toBe("rgba(59, 41, 42, 0.45)");
  });

  it("anything that is not a hex color is ignored, and strength is kept between 0 and 1", () => {
    expect(themeStyle({ colors: { title: "red", page: "url(x)" } })).toEqual({});
    expect((themeStyle({ lineOpacity: 5 }) as Record<string, string>)["--line"]).toContain(", 1)");
    expect((themeStyle({ lineOpacity: -2 }) as Record<string, string>)["--line"]).toContain(", 0)");
  });

  it("the designed colors are the plum design and the first prototype's wine", () => {
    expect(FEELER_DESIGNED.plum.heading).toBe("#2E1335");
    expect(FEELER_DESIGNED.original.heading).toBe("#6D1226");
    expect(FEELER_DESIGNED.original.ribbon).toBe("#701E32");
    expect(FEELER_DESIGNED.plum.page).toBe("#FDFDFD");
  });

  it("a theme with art, a cover or corner changes is not the designed journal", () => {
    expect(isDesigned({ cover: { image: "data:image/png;base64,AA" } })).toBe(false);
    expect(isDesigned({ corners: { scale: 1.2 } })).toBe(false);
    expect(isDesigned({ lineOpacity: 0.3 })).toBe(false);
    expect(isDesigned({ colors: { gold: "#000000" } })).toBe(false);
  });
});
