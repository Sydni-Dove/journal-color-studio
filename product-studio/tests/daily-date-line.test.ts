/**
 * Undated daily pages: the "Date ____" / "Day ____" write-in lines (Sydni, Dec 8: "Add those settings", "and no lines too").
 *   solid    absent settings = a solid drawn line (Sydni, Dec 31: books with no style chosen switch to solid)
 *   typed    the original typed underscores, when chosen
 *   drawn    solid, dashed or dotted lines of the chosen length and thickness
 *   none     labels only
 *   labels   "Date" and "Day" can be renamed
 */
import { describe, expect, it } from "vitest";
import { resolveDocument, solvePage } from "../src/engines/document/resolve";
import { computeUsage } from "../src/engines/document/usage";
import { heuristicMeasurer } from "../src/engines/typography/textMeasure";
import { validateProject } from "../src/engines/validation/validate";
import { addDaily } from "../src/engines/recipe/pageBuilder";
import { RECIPE_PRESETS } from "../src/presets/layouts/recipePresets";
import { createProject } from "../src/presets/products/projectFactory";
import type { LayoutNode } from "../src/types/layout";
import type { DailyDateLineOptions } from "../src/types/project";

type Text = Extract<LayoutNode, { type: "text" }>;
type Lines = Extract<LayoutNode, { type: "lines" }>;

const undatedPlanner = (size: string, dailyDateLine?: DailyDateLineOptions) =>
  createProject("planner", {
    name: "Mini",
    dimensions: { sizePresetId: size, orientation: "portrait" },
    production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true } as never,
    calendar: { startDate: "2027-01-01", endDate: "2027-12-31", weekStart: 1, sixRowMonths: true, undated: { unit: "day", count: 3 } },
    recipe: { items: [], ordering: "chronological", structure: addDaily([]) },
    ...(dailyDateLine ? { layoutOptions: { dailyDateLine } } : {}),
  } as never);
const pad = (size: string, dailyDateLine?: DailyDateLineOptions) => {
  const r = RECIPE_PRESETS.find((x) => x.id === "notepad-daily")!;
  return createProject("notepad", {
    dimensions: { sizePresetId: size, orientation: "portrait" },
    production: { bindingType: "glued-pad", boundEdge: "top", printProfileId: "notepad-top-glued", sheetsPerPad: 50 },
    recipe: r.build({ count: 1, sheets: 50 }),
    layoutOptions: { ...r.layoutOptions, ...(dailyDateLine ? { dailyDateLine } : {}) },
  });
};
const firstDaily = (p: ReturnType<typeof createProject>) => {
  const doc = resolveDocument(p);
  return solvePage(doc, doc.recipe.pages.findIndex((x) => x.layoutId === "planner-daily" || x.layoutId === "notepad-daily"));
};
const texts = (nodes: LayoutNode[]) => nodes.filter((n): n is Text => n.type === "text").map((n) => n.text);
const lines = (nodes: LayoutNode[]) => nodes.filter((n): n is Lines => n.type === "lines" && n.component === "PageHeader");
const problems = (p: ReturnType<typeof createProject>) => validateProject(p, heuristicMeasurer).issues.filter((x) => x.severity !== "info" && x.rule !== "page-count");

describe("undated daily planner: Date and Day write-in lines", () => {
  it("no settings: solid drawn lines (the default)", () => {
    const n = firstDaily(undatedPlanner("7x9")).nodes;
    expect(texts(n)).toContain("Date");
    expect(texts(n)).toContain("Day");
    expect(texts(n).some((x) => /_/.test(x))).toBe(false);
    expect(lines(n).map((l) => l.dash)).toEqual([undefined, undefined]);
  });
  it("typed underscores when chosen: exactly the old look", () => {
    const n = firstDaily(undatedPlanner("7x9", { style: "typed" })).nodes;
    expect(texts(n).some((x) => /^Date _+$/.test(x))).toBe(true);
    expect(texts(n).some((x) => /^Day _+$/.test(x))).toBe(true);
    expect(lines(n)).toHaveLength(0);
  });

  for (const style of ["solid", "dashed", "dotted"] as const) {
    it(`${style}: real lines after "Date" and "Day", of the chosen length and thickness`, () => {
      const p = undatedPlanner("7x9", { style, lengthIn: 1.2, weightPt: 1 });
      const n = firstDaily(p).nodes;
      expect(texts(n)).toContain("Date");
      expect(texts(n)).toContain("Day");
      expect(texts(n).some((x) => /_/.test(x))).toBe(false);
      const ls = lines(n);
      expect(ls.map((l) => l.id).sort()).toEqual(["dy-day-line", "dy-header-line"]);
      for (const l of ls) {
        expect(l.to - l.from).toBeCloseTo(1.2, 6);
        expect(l.strokePt).toBe(1);
        expect(l.dash).toBe(style === "solid" ? undefined : style);
      }
      expect(problems(p)).toEqual([]);
    });
  }

  it("the Day line ends at the header's right edge; the Date line follows its label", () => {
    const n = firstDaily(undatedPlanner("7x9", { style: "solid" })).nodes;
    const rule = n.find((x) => x.id === "dy-header-rule")!;
    const day = lines(n).find((l) => l.id === "dy-day-line")!;
    expect(day.to).toBeCloseTo(rule.rect.x + rule.rect.w, 6);
    const date = lines(n).find((l) => l.id === "dy-header-line")!;
    expect(date.from).toBeGreaterThan(rule.rect.x);
    expect(date.to).toBeLessThan(day.from);
  });

  it("no lines: the labels alone", () => {
    const p = undatedPlanner("7x9", { style: "none" });
    const n = firstDaily(p).nodes;
    expect(texts(n)).toContain("Date");
    expect(texts(n)).toContain("Day");
    expect(lines(n)).toHaveLength(0);
    expect(problems(p)).toEqual([]);
  });

  it("renamed labels, with typed or drawn lines", () => {
    expect(texts(firstDaily(undatedPlanner("7x9", { style: "typed", dateLabel: "Fecha", dayLabel: "Día" })).nodes).filter((x) => /^(Fecha|Día) _+$/.test(x))).toHaveLength(2);
    const t = texts(firstDaily(undatedPlanner("7x9", { style: "dotted", dateLabel: "Today", dayLabel: "Weekday" })).nodes);
    expect(t).toContain("Today");
    expect(t).toContain("Weekday");
  });

  it("the rest of the daily page does not move", () => {
    const body = (p: ReturnType<typeof createProject>) => firstDaily(p).nodes.filter((n) => !/^dy-(header|day)/.test(n.id)).map((n) => `${n.id}:${n.rect.x.toFixed(3)},${n.rect.y.toFixed(3)}`);
    expect(body(undatedPlanner("7x9", { style: "dashed" }))).toEqual(body(undatedPlanner("7x9")));
  });

  it("the settings show only for undated daily pages", () => {
    expect(computeUsage(resolveDocument(undatedPlanner("7x9"))).dailyDateLine).toBe(true);
    const dated = createProject("planner", { calendar: { startDate: "2027-01-01", endDate: "2027-01-03", weekStart: 1, sixRowMonths: true }, recipe: { items: [], ordering: "chronological", structure: addDaily([]) } } as never);
    expect(computeUsage(resolveDocument(dated)).dailyDateLine).toBe(false);
  });
});

describe("undated daily planner sheet (pad): the Date line", () => {
  for (const size of ["5.5x8.5", "8.5x11"]) {
    it(`${size}: solid by default; typed, dotted or none when chosen`, () => {
      expect(lines(firstDaily(pad(size)).nodes)).toHaveLength(1);
      expect(texts(firstDaily(pad(size, { style: "typed" })).nodes).some((x) => /^Date _+$/.test(x))).toBe(true);
      for (const style of ["solid", "dotted", "none"] as const) {
        const p = pad(size, { style });
        const n = firstDaily(p).nodes;
        expect(texts(n)).toContain("Date");
        expect(lines(n)).toHaveLength(style === "none" ? 0 : 1);
        expect(problems(p)).toEqual([]);
      }
      expect(computeUsage(resolveDocument(pad(size))).dailyDateLine).toBe(true);
    });
  }
});

describe("small pages", () => {
  for (const size of ["4x6", "5.5x8.5", "7x9"]) {
    it(`${size}: the Date line stops before the Day label, even at the longest length`, () => {
      const n = firstDaily(undatedPlanner(size, { style: "solid", lengthIn: 4 })).nodes;
      const date = lines(n).find((l) => l.id === "dy-header-line")!;
      const day = lines(n).find((l) => l.id === "dy-day-line")!;
      // "Day" in its small label type and its gap sit between the two lines, with room to spare.
      expect(date.to).toBeLessThan(day.from - 0.35);
      expect(date.to - date.from).toBeCloseTo(day.to - day.from, 6);
    });
  }
});

describe("Day label look (Sydni, Dec 8: \"Day is a diff color and font size as Date\")", () => {
  const node = (n: LayoutNode[], id: string) => n.find((x) => x.id === id)!;
  it("absent: the small label type, as before", () => {
    const n = firstDaily(undatedPlanner("5.5x8.5", { style: "solid" })).nodes;
    expect((node(n, "dy-day") as Text).role).toBe("label");
  });
  for (const style of ["typed", "solid", "dotted", "none"] as const) {
    it(`${style}, "Same as Date": Day in the Date's type, on the Date's line, fitting the page`, () => {
      for (const size of ["4x6", "franklin-compact", "5.5x8.5", "7x9"]) {
        const p = undatedPlanner(size, { style, dayStyle: "date" });
        const n = firstDaily(p).nodes;
        const date = node(n, "dy-header-title") as Text, day = node(n, "dy-day") as Text;
        expect(day.role).toBe(date.role);
        expect(day.rect.y).toBeCloseTo(date.rect.y, 6);
        expect(day.rect.h).toBeCloseTo(date.rect.h, 6);
        if (style !== "typed" && style !== "none") {
          expect(lines(n).find((l) => l.id === "dy-day-line")!.positions[0]).toBeCloseTo(lines(n).find((l) => l.id === "dy-header-line")!.positions[0], 6);
        }
        expect(problems(p).filter((x) => /collision|overflow|overlap/.test(x.rule)).map((x) => x.message), size).toEqual([]);
      }
    });
  }
});

describe("typed underscores on small pages", () => {
  for (const size of ["4x6", "franklin-compact"]) {
    it(`${size}: "Date ____" and "Day ____" no longer overlap (the underscores shorten)`, () => {
      const p = undatedPlanner(size, { style: "typed" });
      expect(problems(p).filter((x) => x.rule === "text-collision").map((x) => x.message)).toEqual([]);
      const t = texts(firstDaily(p).nodes);
      expect(t.some((x) => /^Date _{4,}$/.test(x))).toBe(true);
      expect(t.some((x) => /^Day _{4,}$/.test(x))).toBe(true);
    });
  }
});

describe("one setting for every undated page (Sydni, Dec 31)", () => {
  const book = (layoutIds: string[], dailyDateLine?: DailyDateLineOptions) =>
    createProject("planner", {
      name: "Undated",
      dimensions: { sizePresetId: "8.5x11", orientation: "portrait" },
      production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true },
      calendar: { startDate: "2027-01-01", endDate: "2027-12-31", weekStart: 1, sixRowMonths: true, undated: { unit: "week", count: 2 } },
      recipe: { items: layoutIds.map((layoutId, i) => ({ id: `i${i}`, layoutId, repeat: { kind: layoutId.includes("monthly") ? "every-month" : layoutId.includes("daily") ? "every-day" : "every-week" } })), ordering: "chronological" },
      ...(dailyDateLine ? { layoutOptions: { dailyDateLine } } : {}),
    } as never);
  const header = (p: ReturnType<typeof book>, layoutId: string, part = 0) => {
    const doc = resolveDocument(p);
    const n = solvePage(doc, doc.recipe.pages.findIndex((x) => x.layoutId === layoutId && (x.spreadPart ?? 0) === part)).nodes;
    return { texts: texts(n), lines: n.filter((x): x is Lines => x.type === "lines" && /(header|date|weekday)-line$/.test(x.id)) };
  };
  const cases: [string, number, RegExp][] = [
    ["planner-monthly", 0, /^Month$/],
    ["planner-weekly-spread", 0, /^Week of$/],
    ["planner-weekly-spread", 1, /^Month$/],
    ["weekly-plan-spread", 0, /^Week of$/],
    ["weekly-plan-mwg-spread", 0, /^Week of$/],
    ["daily-luxury-execution", 0, /^Date$/],
  ];
  for (const [id, part, label] of cases) {
    it(`${id}${part ? " (right page)" : ""}: solid by default, each style followed, typed keeps the old text`, () => {
      const d = header(book([id]), id, part);
      expect(d.texts.some((t) => label.test(t))).toBe(true);
      const dateText = (t: string) => /^(Month|Week of|Date|Day)\b/.test(t) || /^_+$/.test(t);
      expect(d.texts.filter(dateText).some((t) => /_{4,}/.test(t))).toBe(false);
      expect(d.lines.length).toBeGreaterThan(0);
      expect(d.lines.every((l) => l.dash === undefined)).toBe(true);
      expect(header(book([id], { style: "dashed" }), id, part).lines.every((l) => l.dash === "dashed")).toBe(true);
      expect(header(book([id], { style: "dotted", weightPt: 1.5 }), id, part).lines.every((l) => l.dash === "dotted" && l.strokePt === 1.5)).toBe(true);
      expect(header(book([id], { style: "typed" }), id, part).texts.filter(dateText).some((t) => /_{4,}/.test(t))).toBe(true);
      expect(header(book([id], { style: "typed" }), id, part).lines).toHaveLength(0);
      const p = book([id]);
      expect(problems(p).filter((x) => /collision|overflow|overlap/.test(x.rule)).map((x) => x.message)).toEqual([]);
    });
  }
  it("no line: the labels alone on the monthly and weekly", () => {
    expect(header(book(["planner-monthly"], { style: "none" }), "planner-monthly").lines).toHaveLength(0);
    expect(header(book(["planner-weekly-spread"], { style: "none" }), "planner-weekly-spread").lines).toHaveLength(0);
  });
  it("the setting shows for any undated planner page, and not for dated books", () => {
    for (const [id] of cases) expect(computeUsage(resolveDocument(book([id]))).dailyDateLine, id).toBe(true);
    const dated = createProject("planner", { calendar: { startDate: "2027-01-01", endDate: "2027-03-31", weekStart: 1, sixRowMonths: true }, recipe: { items: [{ id: "m", layoutId: "planner-monthly", repeat: { kind: "every-month" } }], ordering: "chronological" } } as never);
    expect(computeUsage(resolveDocument(dated)).dailyDateLine).toBe(false);
  });
});
