/**
 * THE FEELER JOURNAL (Dove Expressions, Prototype 3): page plan and geometry.
 *
 * Built from the build spec (docs/feeler-journal/Feeler_Journal_Build_Spec.md on the journal app's
 * docs/feeler-journal-spec branch). Every page is laid out from the margins below, in inches, so the
 * interior and the cover can each be switched between 7 × 10, 8 × 10 and 8.5 × 11 in without redesigning
 * a page. The number of guided entries is a setting (not yet decided: 10, 15, 20 or 25).
 */

export type FeelerSizeId = "7x10" | "8x10" | "8.5x11";
export const FEELER_SIZES: Record<FeelerSizeId, { label: string; w: number; h: number }> = {
  "7x10": { label: "7 × 10 in", w: 7, h: 10 },
  "8x10": { label: "8 × 10 in", w: 8, h: 10 },
  "8.5x11": { label: "8.5 × 11 in", w: 8.5, h: 11 },
};

/** Margins at every size (inches). Binding = inside edge: left on right-hand pages, right on left-hand pages. */
export const FEELER_MARGINS = { binding: 0.75, outer: 0.5, top: 0.55, bottom: 0.55 } as const;
/** Running-head and footer bands inside the margins. */
export const FEELER_BANDS = { head: 0.3, foot: 0.3 } as const;
/** College rule, 9/32 in. */
export const FEELER_ROW = 9 / 32;
/** The prompt column on the left of every guided entry page, and the gap before the writing lines. */
export const FEELER_PROMPT_COL = { width: 0.98, gap: 0.17, contentTop: 0.62 } as const;

export const FEELER_COLORS = {
  // Deep plum for titles, labels and headings (replaced wine #6D1226 and ribbon #701E32, Dec 4); the shaded
  // boxes are a 30% wash of dusty lavender #9C8E9F on the page (replaced blush #F6E6E5).
  deep: "#2E1335", gold: "#DF971D", wash: "#E1DDE2", charcoal: "#1B1717",
  // Plum and orange (Dec 5): orange in place of gold; lines plum #5E2554 at 55%, 0.65 pt.
  deepPlum: "#4A183A", ribbonPlum: "#5E2554", orange: "#E07B39",
  // The original Prototype 3 colors, still offered as "Original colors".
  wine: "#6D1226", ribbon: "#701E32", blush: "#F6E6E5",
  plum: "#3B292A", mauve: "#9C8E9F", page: "#FDFDFD", band: "#34163C", bandGold: "#E6A742", ink: "#1D2A5C",
} as const;

export const FEELER_ENTRY_OPTIONS = [1, 10, 15, 20, 25] as const;

export type FeelerSettings = {
  interior: FeelerSizeId;
  cover: FeelerSizeId;
  /** Guided entries (10 pages each). 1 = the 48-page prototype. */
  entries: number;
  /** The Interior Guide page is for review only, not part of the final journal. */
  interiorGuide: boolean;
  /** Deep plum titles with the lavender wash (Dec 4), the original wine, ribbon and blush (Prototype 3), or plum and orange (Dec 5). */
  colors: FeelerColors;
  /** The watercolor corners: the cover's purple, the original wine art, or the violet and orange art (Dec 5). */
  corners: FeelerColors;
};
export type FeelerColors = "plum" | "original" | "orange";
export const DEFAULT_FEELER_SETTINGS: FeelerSettings = { interior: "8x10", cover: "8.5x11", entries: 1, interiorGuide: true, colors: "orange", corners: "orange" };
/** Saved settings older than this opened on Deep Plum; they switch once to Plum and orange (Sydni, Dec 5). */
export const FEELER_DEFAULTS_VERSION = 2;

/** Geometry of an interior page: the text block and its body (inside the head and footer bands). */
export function pageGeometry(size: FeelerSizeId, side: "left" | "right") {
  const { w, h } = FEELER_SIZES[size];
  const { binding, outer, top, bottom } = FEELER_MARGINS;
  const left = side === "right" ? binding : outer;
  const blockW = w - binding - outer;
  const bodyTop = top + FEELER_BANDS.head;
  const bodyH = h - top - bottom - FEELER_BANDS.head - FEELER_BANDS.foot;
  return {
    w, h, left, blockW, top, bodyTop, bodyH,
    /** Writing lines on a full lined page, and their length beside the prompt column. */
    lines: Math.floor(bodyH / FEELER_ROW + 1e-6),
    lineLength: blockW - FEELER_PROMPT_COL.width - FEELER_PROMPT_COL.gap,
  };
}

export type FeelerSection = "record" | "brainstorm" | "interpretation" | "application" | "revisit";

/** Every page kind, in the order the journal prints them. */
export type FeelerPageKind =
  | { kind: "cover" }
  | { kind: "blank" }
  | { kind: "title" }
  | { kind: "interiorGuide" }
  | { kind: "foundations" }
  | { kind: "teaching"; n: 1 | 2 | 3 | 4 | 5 }
  | { kind: "howToUse" }
  | { kind: "guidelines" }
  | { kind: "divider"; id: "samples" | "guided" | "templates" }
  | { kind: "sampleStory"; sample: 1 | 2 }
  | { kind: "sampleContinued"; sample: 1 | 2 }
  | { kind: "entryReview"; sample?: 1 | 2 }
  | { kind: "whereIAmNow"; sample?: 1 | 2 }
  | { kind: "tracker"; which: "discernment" | "pattern"; continued: boolean }
  | { kind: "seasonSummary" }
  | { kind: "entry"; section: FeelerSection; continued: boolean }
  | { kind: "patterns"; continued: boolean }
  | { kind: "template"; id: "record" | "brainstorm" | "interpretation" | "application" | "revisit" | "prayer" | "free" | "map" };

export type FeelerPage = FeelerPageKind & {
  /** 1-based position in the PDF (cover = 1). Odd = right-hand page. */
  pdf: number;
  side: "left" | "right";
  /** Printed page number (null = unnumbered). The numbering counts from the inside cover, as in the prototype. */
  number: number | null;
  /** Which guided entry (1-based) an entry page belongs to. */
  entryOf?: number;
};

/** The ten pages of one guided entry (starts on a left-hand page so its sections open as spreads). */
export const GUIDED_ENTRY: FeelerPageKind[] = [
  { kind: "entry", section: "record", continued: false },
  { kind: "entry", section: "record", continued: true },
  { kind: "entry", section: "brainstorm", continued: false },
  { kind: "entry", section: "brainstorm", continued: true },
  { kind: "entry", section: "interpretation", continued: false },
  { kind: "entry", section: "application", continued: false },
  { kind: "entry", section: "revisit", continued: false },
  { kind: "entry", section: "revisit", continued: true },
  { kind: "entryReview" },
  { kind: "whereIAmNow" },
];

const UNNUMBERED = new Set(["cover", "blank", "title", "divider"]);

/** The whole journal, page by page. */
export function feelerPages(s: FeelerSettings): FeelerPage[] {
  const seq: (FeelerPageKind & { entryOf?: number })[] = [
    { kind: "cover" },
    { kind: "blank" },
    { kind: "title" },
    // The Interior Guide is review-only; without it a blank page keeps every later page on its side.
    s.interiorGuide ? { kind: "interiorGuide" } : { kind: "blank" },
    { kind: "foundations" },
    { kind: "teaching", n: 1 }, { kind: "teaching", n: 2 }, { kind: "teaching", n: 3 }, { kind: "teaching", n: 4 }, { kind: "teaching", n: 5 },
    { kind: "howToUse" },
    { kind: "guidelines" },
    { kind: "divider", id: "samples" },
    { kind: "sampleStory", sample: 1 }, { kind: "sampleContinued", sample: 1 }, { kind: "entryReview", sample: 1 }, { kind: "whereIAmNow", sample: 1 },
    { kind: "sampleStory", sample: 2 }, { kind: "sampleContinued", sample: 2 }, { kind: "entryReview", sample: 2 }, { kind: "whereIAmNow", sample: 2 },
    { kind: "tracker", which: "discernment", continued: false }, { kind: "tracker", which: "pattern", continued: false },
    { kind: "tracker", which: "discernment", continued: true }, { kind: "tracker", which: "pattern", continued: true },
    { kind: "seasonSummary" },
    { kind: "divider", id: "guided" },
  ];
  const n = Math.max(1, Math.round(s.entries));
  for (let e = 1; e <= n; e++) for (const p of GUIDED_ENTRY) seq.push({ ...p, entryOf: e });
  seq.push(
    { kind: "patterns", continued: false }, { kind: "patterns", continued: true },
    { kind: "divider", id: "templates" },
    ...(["record", "brainstorm", "interpretation", "application", "revisit", "prayer", "free", "map"] as const).map((id) => ({ kind: "template" as const, id })),
  );
  return seq.map((p, i) => {
    const pdf = i + 1;
    return { ...p, pdf, side: pdf % 2 === 1 ? "right" : "left", number: UNNUMBERED.has(p.kind) || (p.kind === "blank") ? null : pdf - 2 } as FeelerPage;
  });
}

/** Pages that carry "ENTRY NO. ____" on the binding side. */
export const isEntryPage = (p: FeelerPage) => p.kind === "entry" || ((p.kind === "entryReview" || p.kind === "whereIAmNow") && !p.sample);
