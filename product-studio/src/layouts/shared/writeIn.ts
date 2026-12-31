/**
 * Date write-in lines on undated pages ("Month ____", "Week of ____", "Date ____", "Day ____"): one setting
 * for the whole book (layoutOptions.dailyDateLine). Drawn lines (solid, dotted, dashed), labels only, or the
 * original typed underscores.
 */
import { FILL_IN } from "../../engines/calendar/calendar";
import { STUDIO_STROKES } from "../../presets/studioDefaults";
import type { LayoutDiagnostic, LayoutNode, LinesNode, SemanticTextKey, TextAnchor } from "../../types/layout";
import type { FillInLineStyle, LayoutOptions } from "../../types/project";
import { headerTitle, positionText, type TextZones } from "./components";
import { rule } from "./nodes";
import type { LayoutContext } from "./types";

/** Drawn write-in lines: their default length (inches) and the limits the settings allow. */
export const DATE_LINE = { lengthIn: 1.5, minLengthIn: 0.3, maxLengthIn: 4, minWeightPt: 0.25, maxWeightPt: 3 } as const;

/** The book's write-in line settings, with defaults (absent style = a solid line). */
export function dailyDateLineOf(o: Pick<LayoutOptions, "dailyDateLine">, dateWord: string) {
  const d = o.dailyDateLine ?? {};
  const style: FillInLineStyle = d.style ?? "solid";
  return {
    style,
    lengthIn: Math.min(DATE_LINE.maxLengthIn, Math.max(DATE_LINE.minLengthIn, d.lengthIn ?? DATE_LINE.lengthIn)),
    weightPt: Math.min(DATE_LINE.maxWeightPt, Math.max(DATE_LINE.minWeightPt, d.weightPt ?? STUDIO_STROKES.writingLinePt)),
    dateLabel: d.dateLabel?.trim() || dateWord,
    dayLabel: d.dayLabel?.trim() || "Day",
    dayMatchesDate: d.dayStyle === "date",
  };
}
export type DateLine = ReturnType<typeof dailyDateLineOf>;

/** Room a drawn line takes after its label (none for labels only or typed underscores). */
export const trailOf = (f: DateLine, gap: number) => (f.style === "none" || f.style === "typed" ? 0 : gap + f.lengthIn);

/** One drawn write-in line (solid, dashed or dotted), in the writing-line color. */
export function writeInLine(id: string, x1: number, x2: number, y: number, f: DateLine, component: LinesNode["component"] = "PageHeader"): LinesNode[] {
  if (f.style === "none" || f.style === "typed") return [];
  return [{
    type: "lines", id, component, rect: { x: x1, y, w: x2 - x1, h: 0 }, functional: true,
    orientation: "horizontal", positions: [y], from: x1, to: x2, strokePt: f.weightPt, color: "line", opacity: 1,
    ...(f.style === "solid" ? {} : { dash: f.style }),
  }];
}

/** A label followed by the book's write-in: "Month ____" as typed text, or the label with a drawn line. */
export const typedWriteIn = (label: string) => (label ? `${label} ${FILL_IN}` : FILL_IN);

/**
 * A header title that is a label with its write-in after it ("Week of ____"), placed like any header title
 * (left, right or centred; footer too). Typed underscores keep the original text exactly. Keeps headerTitle's
 * ids (`<id>-title`, `<id>-rule`); the drawn line is `<id>-line`.
 */
export function writeInHeaderTitle(
  id: string,
  ctx: LayoutContext,
  zones: TextZones,
  key: SemanticTextKey,
  label: string,
  role: "monthTitle" | "weekTitle" | "pageTitle" | "productTitle",
  defaultAnchor: TextAnchor,
  f: DateLine,
): { nodes: LayoutNode[]; diagnostics: LayoutDiagnostic[] } {
  if (f.style === "typed") return headerTitle(id, ctx, zones, key, typedWriteIn(label), role, defaultAnchor);
  const s = ctx.spacing;
  const h = zones.header;
  // Labels only with no label (the plan spread's recto): nothing to write on, so keep a line there.
  const g = !label && f.style === "none" ? { ...f, style: "solid" as const } : f;
  const trail = label ? trailOf(g, s.checkboxGap) : g.lengthIn;
  const t = positionText(ctx, key, zones, `${id}-title`, label, role, defaultAnchor, { trailingIn: trail });
  const y = t.ink.y + t.ink.h - s.boxPadding;
  return {
    nodes: [
      t.node,
      ...writeInLine(`${id}-line`, t.ink.x + t.ink.w - g.lengthIn, t.ink.x + t.ink.w, y, g),
      rule(`${id}-rule`, h.x, h.y + h.h, h.x + h.w, h.y + h.h, { strokePt: STUDIO_STROKES.headerRulePt, component: "PageHeader" }),
    ],
    diagnostics: t.diagnostics,
  };
}
