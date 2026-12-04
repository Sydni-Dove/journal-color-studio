/**
 * THE FEELER JOURNAL: a theme. The pages are drawn from CSS variables; a theme overrides some of them and the corner
 * art, without touching the journal's words or layout. No theme (or an empty one) draws the journal exactly as designed.
 * The Product Studio and Journal Color Studio draw the same pages from this one renderer.
 */
import type { CSSProperties } from "react";

/** The colors a maker can change, each independently. */
export const FEELER_COLOR_ROLES = [
  { key: "title", group: "Titles and headings", label: "Page titles", hint: "The script title at the top of a page", css: "--title", from: "deep" },
  { key: "heading", group: "Titles and headings", label: "Headings and labels", hint: "Section headings, field labels, running heads, page numbers", css: "--deep", from: "deep" },
  { key: "ribbon", group: "Ribbons", label: "Ribbon background", hint: "Section ribbons and numbered circles", css: "--ribbon", from: "ribbon" },
  { key: "ribbonText", group: "Ribbons", label: "Ribbon text", hint: "The words on a ribbon", css: "--ribbon-text", from: "ribbonText" },
  { key: "gold", group: "Gold", label: "Gold accents and dividers", hint: "Rules beside titles, ribbon slash, dividers, bullets", css: "--gold", from: "gold" },
  { key: "body", group: "Words", label: "Body text", hint: "Paragraphs and teaching", css: "--charcoal", from: "charcoal" },
  { key: "prompt", group: "Words", label: "Margin prompts", hint: "The prompts and hints beside the writing lines", css: "--plum", from: "plum" },
  { key: "line", group: "Lines", label: "Writing lines", hint: "College rule, fill-in lines, table lines (strength below)", css: "--line", from: "line" },
  { key: "wash", group: "Boxes and tables", label: "Shaded boxes", hint: "Field boxes and shaded panels", css: "--wash", from: "wash" },
  { key: "thead", group: "Boxes and tables", label: "Tracker header", hint: "The header row of the trackers", css: "--thead", from: "ribbon" },
  { key: "theadText", group: "Boxes and tables", label: "Tracker header text", hint: "The words in the header row", css: "--thead-text", from: "ribbonText" },
  { key: "rowAlt", group: "Boxes and tables", label: "Alternating rows", hint: "Every second tracker row", css: "--rowalt", from: "wash" },
  { key: "page", group: "Page", label: "Page background", hint: "The paper", css: "--page", from: "page" },
] as const;
export type FeelerColorRole = (typeof FEELER_COLOR_ROLES)[number]["key"];

/** The designed colors (deep plum). `original` = the first prototype's wine. */
export const FEELER_DESIGNED: Record<"plum" | "original", Record<FeelerColorRole, string>> = {
  plum: { title: "#2E1335", heading: "#2E1335", ribbon: "#2E1335", ribbonText: "#FFFFFF", gold: "#DF971D", body: "#1B1717", prompt: "#3B292A", line: "#3B292A", wash: "#E1DDE2", thead: "#2E1335", theadText: "#FFFFFF", rowAlt: "#E1DDE2", page: "#FDFDFD" },
  original: { title: "#6D1226", heading: "#6D1226", ribbon: "#701E32", ribbonText: "#FFFFFF", gold: "#DF971D", body: "#1B1717", prompt: "#3B292A", line: "#3B292A", wash: "#F6E6E5", thead: "#701E32", theadText: "#FFFFFF", rowAlt: "#F6E6E5", page: "#FDFDFD" },
};
export const FEELER_DESIGNED_LINE_OPACITY = 0.45;

export type FeelerCornerTheme = {
  /** 1 = as designed. */ scale?: number;
  /** Inches the art moves in from its corner (side, top). */ dx?: number; dy?: number;
  /** 0 to 1. */ opacity?: number;
  /** Replacement art (data URLs), each kept as one corner: top, bottom. */ top?: string; bottom?: string;
};

export type FeelerTheme = {
  colors?: Partial<Record<FeelerColorRole, string>>;
  /** Strength of the writing lines, 0 to 1 (designed: 0.45). */
  lineOpacity?: number;
  corners?: FeelerCornerTheme;
  /** The cover art, independent of the interior. */
  cover?: { image?: string };
};

const HEX = /^#[0-9a-f]{6}$/i;
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${+a.toFixed(3)})`;
};

/** The CSS variables a theme sets on a page (nothing for no theme). */
export function themeStyle(theme: FeelerTheme | null | undefined): CSSProperties {
  const out: Record<string, string> = {};
  if (!theme) return out;
  for (const r of FEELER_COLOR_ROLES) {
    const v = theme.colors?.[r.key];
    if (v && HEX.test(v) && r.key !== "line") out[r.css] = v;
  }
  const lineColor = theme.colors?.line && HEX.test(theme.colors.line) ? theme.colors.line : null;
  if (lineColor || theme.lineOpacity !== undefined) {
    const c = lineColor ?? FEELER_DESIGNED.plum.line, o = Math.min(1, Math.max(0, theme.lineOpacity ?? FEELER_DESIGNED_LINE_OPACITY));
    out["--line"] = rgba(c, o);
    out["--cell-line"] = rgba(c, o * 0.31);
    out["--dot"] = rgba(c, Math.min(1, o * 1.22));
  }
  return out as CSSProperties;
}

/** Whether a theme changes anything (an empty theme is the designed journal). */
export const isDesigned = (t: FeelerTheme | null | undefined): boolean =>
  !t || (!Object.keys(t.colors ?? {}).length && t.lineOpacity === undefined && !t.cover?.image && !t.corners);
