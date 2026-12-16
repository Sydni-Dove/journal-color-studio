/**
 * MEMORIAL PAGE (REMEMBER) — one memorial laid out as an editorial keepsake page.
 *
 * What prints is decided by three things kept apart (refinement brief §2):
 *   words      the module's blocks: "title", "meta", "eyebrow", "story" (with dated updates), "reflection",
 *              "scriptures", "word" / "word-meta" (a prophetic word), "quote", "callout", "milestone", "statement",
 *              "cap-<n>" captions;
 *   template   "design" (label = layout id, weight = pictures) and the "look" block (JSON): the design style
 *              (engines/remember/styles.ts), the layout variation, the editorial elements switched on, the book's
 *              typography controls;
 *   overrides  in the look: elements moved, resized, hidden or brought forward, and text boxes and decorations
 *              added to the page. Words are never changed by a design.
 *
 *   pictures   slots `mem-photo-<n>` (group nodes): the artwork engine places each picture in its slot
 *              (placement.slot), cropped and fitted as chosen; frames (thin, double, mat, polaroid), tape and
 *              captions (print or handwritten) are drawn around it.
 *   story      at the body size, never shrunk. It flows region to region and onto continuation pages with
 *              widow / orphan control (no single line of a paragraph alone at the foot or head of a column, a
 *              heading never left at the foot), the scriptures kept together, and a short last page rebalanced
 *              against the page before it. Continuation pages have their own designs (running head, two
 *              columns, quiet) and carry pictures that did not fit the first page.
 */
import { getLayoutMeasurer, styleForRole } from "../../engines/typography/textMeasure";
import type { BoxNode, LayoutMetric, LayoutNode, SolvedPage, TextNode } from "../../types/layout";
import type { Rect } from "../../types/geometry";
import type { ColorToken, TypographyRole } from "../../types/tokens";
import type { TextStyle } from "../../engines/typography/textMeasure";
import { pageFrame } from "../shared/components";
import { box, group, rule } from "../shared/nodes";
import { minimumAreaFit, type FitContext, type LayoutContext, type LayoutDefinition } from "../shared/types";
import { probeContext } from "../shared/promptPages";
import { designStyle, type DesignStyle } from "../../engines/remember/styles";
import type { BookTypography, ElementOverride, FrameStyle, PageElement } from "../../engines/remember/model";

// ---------- Words and look ----------

export type MemorialLook = {
  style?: string;
  variant?: string;
  frame?: FrameStyle;
  tape?: boolean;
  botanical?: boolean;
  texture?: boolean;
  dropCap?: boolean;
  handwritten?: boolean;
  type?: BookTypography;
  /** Width ÷ height of each printed picture (landscape / portrait arrangements). */
  aspects?: number[];
  continuation?: "running" | "columns" | "quiet";
  overrides?: ElementOverride[];
  elements?: PageElement[];
  /** Custom Design fonts. */
  fonts?: { heading?: string; body?: string; script?: string };
};

type Words = {
  title: string; meta: string; eyebrow: string; story: string; reflection: string; scriptures: string; design: string; photos: number; captions: string[];
  word: string; wordMeta: string; quote: string; callout: { ref: string; text: string } | null; milestone: string; statement: string; look: MemorialLook;
};

function parseLook(s: string | undefined): MemorialLook {
  if (!s) return {};
  try {
    const v = JSON.parse(s);
    return v && typeof v === "object" ? (v as MemorialLook) : {};
  } catch {
    return {};
  }
}

function wordsOf(module: FitContext["module"]): Words {
  const blocks = module?.promptSet?.blocks ?? [];
  const get = (id: string) => blocks.find((b) => b.id === id);
  const t = (id: string) => get(id)?.label.trim() ?? "";
  const photos = Math.max(0, Math.min(12, Math.round(get("design")?.weight ?? 0)));
  const callout = t("callout");
  const [ref, ...rest] = callout.split("\n");
  return {
    title: t("title"), meta: t("meta"), eyebrow: t("eyebrow"), story: get("story")?.label ?? "", reflection: t("reflection"), scriptures: t("scriptures"),
    design: get("design")?.label ?? "full-testimony", photos, captions: Array.from({ length: photos }, (_, i) => t(`cap-${i}`)),
    word: t("word"), wordMeta: t("word-meta"), quote: t("quote"), callout: callout ? { ref: ref.trim(), text: rest.join(" ").trim() } : null,
    milestone: t("milestone"), statement: t("statement"), look: parseLook(get("look")?.label),
  };
}

// ---------- Measuring ----------

type Ctx = Pick<LayoutContext, "typography">;
const GAP = 0.2;
const CAPTION_H = 0.34;
const sizeOf = (c: Ctx, role: TypographyRole) => styleForRole(c.typography, role).sizePt;
const leadOf = (c: Ctx, role: TypographyRole) => c.typography.roles[role].lineHeight || 1.4;
const lineH = (c: Ctx, role: TypographyRole) => (sizeOf(c, role) * leadOf(c, role)) / 72;
type Ink = { role: TypographyRole; size: number; lead: number; family?: string; italic?: boolean; caps?: boolean; weight?: number; tracking?: number };
const inkStyle = (c: Ctx, k: Ink): TextStyle => {
  const s = styleForRole(c.typography, k.role);
  return { ...s, sizePt: k.size, ...(k.family ? { family: k.family } : {}), ...(k.weight ? { weight: k.weight } : {}), ...(k.tracking !== undefined ? { trackingEm: k.tracking } : {}) };
};
const inkH = (k: Ink) => (k.size * k.lead) / 72;

function wrapInk(c: Ctx, k: Ink, text: string, width: number): string[] {
  const m = getLayoutMeasurer().measure, st = inkStyle(c, k);
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const w = k.caps ? word.toUpperCase() : word;
      const next = cur ? `${cur} ${w}` : w;
      if (cur && m(next, st) > width) {
        out.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) out.push(cur);
  }
  return out;
}
const widthOf = (c: Ctx, k: Ink, text: string) => getLayoutMeasurer().measure(k.caps ? text.toUpperCase() : text, inkStyle(c, k));
/**
 * Display text (a milestone, a caption) set as large as it can be up to its design size, so it fits `maxW` in at most
 * `maxLines` lines. Never used for the story, which always prints at the body size.
 */
function fitInk(c: Ctx, k: Ink, text: string, maxW: number, maxLines = 1, minSize = 6): { ink: Ink; lines: string[] } {
  let ink = k;
  for (;;) {
    const lines = wrapInk(c, ink, text, maxW);
    if ((lines.length <= maxLines && lines.every((l) => widthOf(c, ink, l) <= maxW)) || ink.size <= minSize) return { ink, lines };
    ink = { ...ink, size: Math.max(minSize, ink.size * 0.92) };
  }
}

function textNode(id: string, rect: Rect, lines: string[], k: Ink, align: TextNode["align"] = "left", color?: ColorToken): TextNode {
  return {
    type: "text", id, component: "Text", rect, functional: true, text: lines.join(" "), role: k.role, align, vAlign: "top", wrap: false,
    fit: { sizePt: k.size, lineHeight: k.lead, lines, ...(k.tracking !== undefined ? { trackingEm: k.tracking } : {}) },
    ...(k.family ? { family: k.family } : {}), ...(k.italic ? { italic: true } : {}), ...(k.weight ? { weight: k.weight } : {}), ...(color ? { color } : {}),
  };
}
const deco = <T extends LayoutNode>(n: T): T => ({ ...n, functional: false });
const fillBox = (id: string, r: Rect, o: Partial<BoxNode>): BoxNode => deco({ ...box(id, r, { stroke: null, strokePt: 0 }), ...o } as BoxNode);
const inset = (r: Rect, l: number, t = l, rr = l, b = t): Rect => ({ x: r.x + l, y: r.y + t, w: Math.max(0.1, r.w - l - rr), h: Math.max(0.1, r.h - t - b) });

// ---------- The page's design (style + look) ----------

type Design = {
  S: DesignStyle;
  frame: Exclude<FrameStyle, "style">;
  tape: boolean; botanical: boolean; texture: boolean; dropCap: boolean; handwritten: boolean;
  align: "left" | "center";
  headingCaps: boolean; headingItalic: boolean; headingScript: boolean;
  caption: Ink; title: (c: Ctx, scale?: number) => Ink; body: Ink; paraGap: number;
  scripture: Ink;
  over: (id: string) => ElementOverride | undefined;
  fonts: { heading?: string; script: string; caption: string };
};

function designOf(c: Ctx, look: MemorialLook): Design {
  const S = designStyle(look.style);
  const t = look.type ?? {};
  const pick = <T,>(v: T | undefined, d: T) => (v === undefined ? d : v);
  const handwritten = t.captions === "handwritten" ? true : t.captions === "print" || t.captions === "serif-italic" ? false : pick(look.handwritten, S.handwrittenCaptions);
  const script = look.fonts?.script ?? S.fonts.script;
  const captionFamily = handwritten ? (S.handwrittenCaptions ? S.fonts.caption : "Caveat") : undefined;
  const headingCaps = t.heading === "caps" ? true : t.heading && t.heading !== "style" ? false : S.titleCaps;
  const body: Ink = { role: "body", size: sizeOf(c, "body"), lead: leadOf(c, "body") };
  const caption: Ink = handwritten
    ? { role: "label", size: Math.max(11, sizeOf(c, "label") * 1.35), lead: 1.1, family: captionFamily, caps: false, tracking: 0 }
    : t.captions === "serif-italic" ? { role: "body", size: Math.max(8.5, sizeOf(c, "body") * 0.85), lead: 1.25, italic: true } : { role: "label", size: sizeOf(c, "label"), lead: 1.25, caps: true };
  const scripture: Ink = t.scripture === "script" ? { role: "accent", size: sizeOf(c, "body") * 1.7, lead: 1.25, family: script, italic: false }
    : t.scripture === "caps" ? { role: "sectionHeading", size: sizeOf(c, "body") * 0.95, lead: 1.5, caps: true }
    : { role: "body", size: sizeOf(c, "body") * 1.1, lead: 1.45, italic: true };
  const over = new Map((look.overrides ?? []).map((o) => [o.id, o] as const));
  return {
    S, frame: look.frame && look.frame !== "style" ? look.frame : S.frame,
    tape: pick(look.tape, S.tape), botanical: pick(look.botanical, S.botanical), texture: pick(look.texture, S.texture !== "none"), dropCap: pick(look.dropCap, S.dropCap), handwritten,
    align: t.align ?? (S.header === "editorial" || S.header === "eyebrow" || S.header === "yearbook" ? "left" : "center"),
    headingCaps, headingItalic: t.heading === "italic", headingScript: t.heading === "script",
    title: (cc, scale = 1) => ({ role: t.heading === "script" ? "accent" : "pageTitle", size: sizeOf(cc, "pageTitle") * scale * (t.heading === "script" ? 1.3 : 1), lead: 1.12, caps: headingCaps, italic: t.heading === "italic", ...(t.heading === "script" ? { family: script } : {}), tracking: c.typography.roles.pageTitle.trackingEm }),
    body, paraGap: pick(t.paragraphSpacing, 0.55), caption, scripture,
    over: (id) => over.get(id), fonts: { heading: look.fonts?.heading, script, caption: captionFamily ?? script },
  };
}

/** An element's planned box, moved / resized by its saved override. */
const placed = (d: Design, id: string, r: Rect): Rect => {
  const o = d.over(id);
  if (!o) return r;
  return { x: r.x + (o.dx ?? 0), y: r.y + (o.dy ?? 0), w: Math.max(0.2, r.w + (o.dw ?? 0)), h: Math.max(0.15, r.h + (o.dh ?? 0)) };
};
const hidden = (d: Design, id: string) => !!d.over(id)?.hidden;

// ---------- Pictures ----------

/** The picture inside a cell: frames take their room, a caption its strip (inside a polaroid's deep bottom edge). */
function slotOf(d: Design, cell: Rect, caption: boolean): Rect {
  switch (d.frame) {
    case "polaroid": return inset(cell, 0.11, 0.11, 0.11, caption ? 0.46 : 0.3);
    case "mat": return inset(cell, 0.16, 0.16, 0.16, 0.16 + (caption ? CAPTION_H : 0));
    case "double": return inset(cell, 0.07, 0.07, 0.07, 0.07 + (caption ? CAPTION_H : 0));
    default: return inset(cell, 0, 0, 0, caption ? CAPTION_H : 0);
  }
}

function drawPhoto(c: Ctx, d: Design, i: number, cell0: Rect, caption: string, nodes: Z[], opts: { tape?: boolean; captionInside?: boolean } = {}) {
  const id = `photo-${i}`;
  if (hidden(d, id)) return;
  const cell = placed(d, id, cell0);
  const z = d.over(id)?.z ?? 0;
  const slot = slotOf(d, cell, !!caption);
  const push = (n: LayoutNode) => nodes.push({ n, z });
  const paper = d.S.colors?.background;
  if (d.frame === "polaroid") {
    push(fillBox(`mem-shadow-${i}`, { x: cell.x + 0.035, y: cell.y + 0.05, w: cell.w, h: cell.h }, { fill: "text", fillOpacity: 0.1, radiusIn: 0.02 }));
    // The white mat drawn as four strips so the picture beneath shows through.
    for (const [k, r] of [
      ["t", { x: cell.x, y: cell.y, w: cell.w, h: slot.y - cell.y }], ["b", { x: cell.x, y: slot.y + slot.h, w: cell.w, h: cell.y + cell.h - slot.y - slot.h }],
      ["l", { x: cell.x, y: slot.y, w: slot.x - cell.x, h: slot.h }], ["r", { x: slot.x + slot.w, y: slot.y, w: cell.x + cell.w - slot.x - slot.w, h: slot.h }],
    ] as const) push(fillBox(`mem-mat-${i}-${k}`, r, { fillHex: "#FFFFFF", fillOpacity: 1 }));
    push({ ...deco(box(`mem-frame-${i}`, cell, { stroke: "border", strokePt: 0.3 })), strokeOpacity: 0.35 } as BoxNode);
  } else if (d.frame === "mat") {
    for (const [k, r] of [
      ["t", { x: cell.x, y: cell.y, w: cell.w, h: slot.y - cell.y }], ["b", { x: cell.x, y: slot.y + slot.h, w: cell.w, h: cell.y + cell.h - slot.y - slot.h }],
      ["l", { x: cell.x, y: slot.y, w: slot.x - cell.x, h: slot.h }], ["r", { x: slot.x + slot.w, y: slot.y, w: cell.x + cell.w - slot.x - slot.w, h: slot.h }],
    ] as const) push(fillBox(`mem-mat-${i}-${k}`, r, { fillHex: paper ? "#FBF7EE" : "#FFFFFF", fillOpacity: 1 }));
    push(deco(box(`mem-frame-${i}`, cell, { stroke: "border", strokePt: 0.6 })));
    push({ ...deco(box(`mem-inner-${i}`, inset(slot, -0.04), { stroke: "border", strokePt: 0.35 })) });
  } else if (d.frame === "double") {
    push(deco(box(`mem-frame-${i}`, inset(slot, -0.07), { stroke: "accent", strokePt: 0.9 })));
    push(deco(box(`mem-inner-${i}`, inset(slot, -0.025), { stroke: "accent", strokePt: 0.4 })));
  } else if (d.frame === "thin") {
    push(deco(box(`mem-frame-${i}`, slot, { stroke: "border", strokePt: 0.6 })));
  }
  push({ ...group(`mem-photo-${i}`, "Section", slot) });
  if (opts.tape ?? d.tape) {
    const tw = Math.min(0.75, cell.w * 0.32), th = 0.2;
    push(fillBox(`mem-tape-${i}-a`, { x: cell.x - 0.12, y: cell.y - th / 2, w: tw, h: th }, { fill: "decorHighlight", fillOpacity: 0.75, radiusIn: 0.01 }));
    push(fillBox(`mem-tape-${i}-b`, { x: cell.x + cell.w - tw + 0.12, y: cell.y - th / 2, w: tw, h: th }, { fill: "accent", fillOpacity: 0.32, radiusIn: 0.01 }));
  }
  if (caption) {
    const k = d.caption;
    const top = d.frame === "polaroid" ? slot.y + slot.h + 0.06 : d.frame === "mat" ? slot.y + slot.h + 0.2 : slot.y + slot.h + (d.frame === "double" ? 0.14 : 0.1);
    const w = d.frame === "polaroid" || d.frame === "mat" ? slot.w : cell.w;
    const x = d.frame === "polaroid" || d.frame === "mat" ? slot.x : cell.x;
    // Every word of a caption prints: smaller (to 6 pt) before it takes a second line.
    const one = fitInk(c, k, caption, w, 1, Math.max(6, k.size * 0.7));
    const fit = one.lines.length <= 1 && one.lines.every((l) => widthOf(c, one.ink, l) <= w) ? one : fitInk(c, k, caption, w, 2, 6);
    const h = Math.max(inkH(fit.ink), fit.lines.length * inkH(fit.ink));
    push(textNode(`mem-cap-${i}`, { x, y: top, w, h }, fit.lines, fit.ink, "center", d.handwritten ? "text" : "mutedText"));
  }
}

// ---------- Ornaments ----------

type Z = { n: LayoutNode; z: number };

function ornamentRule(d: Design, id: string, x: number, y: number, w: number, center: boolean): LayoutNode[] {
  const S = d.S;
  if (d.botanical) return [{ ...textNode(id, { x: center ? x + (w - 1.5) / 2 : x, y: y - 0.06, w: 1.5, h: 0.2 }, [""], { role: "accent", size: 10, lead: 1 }), glyph: "sprig", color: "accent", functional: false }];
  switch (S.rule) {
    case "gold-hair": return [deco(rule(id, x, y, x + w, y, { color: "accent", strokePt: 0.6 }))];
    case "double": {
      const a = center ? x + w * 0.25 : x, b = center ? x + w * 0.75 : x + w * 0.5;
      return [deco(rule(id, a, y - 0.025, b, y - 0.025, { color: "accent", strokePt: 1.1 })), deco(rule(`${id}-2`, a, y + 0.035, b, y + 0.035, { color: "accent", strokePt: 0.4 }))];
    }
    case "short": {
      const a = center ? x + w / 2 - 0.6 : x;
      return [deco(rule(id, a, y, a + 1.2, y, { color: "accent", strokePt: 0.9 }))];
    }
    default: return [];
  }
}

/** A light paper texture (dots, ledger lines or a grid) kept off the pictures. */
function texture(d: Design, area: Rect, avoid: Rect[]): LayoutNode[] {
  if (!d.texture || d.S.texture === "none") return [];
  const out: LayoutNode[] = [];
  const step = d.S.texture === "lines" ? 0.3 : 0.25;
  const clear = (x: number, y: number) => !avoid.some((r) => x > r.x - 0.08 && x < r.x + r.w + 0.08 && y > r.y - 0.08 && y < r.y + r.h + 0.08);
  for (let y = area.y + step / 2, k = 0; y < area.y + area.h; y += step, k++) {
    if (d.S.texture === "lines") {
      // A line per row, broken around pictures.
      let start: number | null = null;
      for (let x = area.x; x <= area.x + area.w + 1e-6; x += 0.05) {
        const ok = clear(x, y) && x < area.x + area.w;
        if (ok && start === null) start = x;
        if (!ok && start !== null) {
          if (x - start > 0.2) out.push({ ...deco(rule(`mem-tex-${k}-${out.length}`, start, y, x, y, { color: "line", strokePt: 0.3 })), opacity: 0.35 });
          start = null;
        }
      }
      continue;
    }
    const xs: number[] = [];
    for (let x = area.x + step / 2; x < area.x + area.w; x += step) if (clear(x, y)) xs.push(+x.toFixed(3));
    if (xs.length) out.push({ type: "dots", id: `mem-tex-${k}`, component: "DotGrid", rect: { x: area.x, y, w: area.w, h: 0.01 }, functional: false, xs, ys: [+y.toFixed(3)], dotPt: d.S.texture === "grid" ? 1 : 1.3, color: "line", opacity: d.S.texture === "grid" ? 0.35 : 0.45 });
  }
  return out;
}

// ---------- Set-apart blocks: pull quote, scripture callout, statement, prophetic word, reflection, milestone ----------

type Feature = { id: string; h: (w: number) => number; draw: (r: Rect) => LayoutNode[] };

function features(c: Ctx, d: Design, w: Words): Record<"quote" | "callout" | "statement" | "word" | "reflection", Feature | null> {
  const qInk: Ink = { role: "pageTitle", size: Math.max(14, sizeOf(c, "body") * 1.65), lead: 1.3, italic: true, family: d.fonts.heading, tracking: 0 };
  const labelInk: Ink = { role: "sectionHeading", size: Math.max(7.5, sizeOf(c, "label")), lead: 1.4, caps: true };
  const bodyInk = d.body;
  const sInk: Ink = { role: "pageTitle", size: Math.max(12, sizeOf(c, "body") * 1.3), lead: 1.35, italic: true, family: d.fonts.heading, tracking: 0 };
  const wordInk: Ink = { role: "body", size: sizeOf(c, "body") * 1.08, lead: 1.5, italic: true };
  return {
    quote: w.quote ? {
      id: "quote",
      h: (width) => wrapInk(c, qInk, `“${w.quote}”`, width - 0.3).length * inkH(qInk) + 0.42,
      draw: (r) => {
        const lines = wrapInk(c, qInk, `“${w.quote}”`, r.w - 0.3);
        return [
          deco(rule("mem-quote-top", r.x + r.w * 0.3, r.y + 0.06, r.x + r.w * 0.7, r.y + 0.06, { color: "accent", strokePt: 0.8 })),
          textNode("mem-quote", { x: r.x + 0.15, y: r.y + 0.2, w: r.w - 0.3, h: lines.length * inkH(qInk) }, lines, qInk, "center", "primary"),
          deco(rule("mem-quote-bottom", r.x + r.w * 0.3, r.y + r.h - 0.08, r.x + r.w * 0.7, r.y + r.h - 0.08, { color: "accent", strokePt: 0.8 })),
        ];
      },
    } : null,
    callout: w.callout ? {
      id: "callout",
      h: (width) => inkH(labelInk) + (w.callout!.text ? wrapInk(c, d.scripture, w.callout!.text, width - 0.45).length * inkH(d.scripture) : 0) + 0.34,
      draw: (r) => {
        const lines = w.callout!.text ? wrapInk(c, d.scripture, w.callout!.text, r.w - 0.45) : [];
        return [
          fillBox("mem-callout-bg", r, { fill: "accent", fillOpacity: d.S.id === "clean-print" ? 0 : 0.07, radiusIn: 0.03 }),
          deco(rule("mem-callout-bar", r.x + 0.04, r.y + 0.08, r.x + 0.04, r.y + r.h - 0.08, { color: "accent", strokePt: 2.2 })),
          ...(lines.length ? [textNode("mem-callout", { x: r.x + 0.3, y: r.y + 0.14, w: r.w - 0.45, h: lines.length * inkH(d.scripture) }, lines, d.scripture, "left", "text")] : []),
          textNode("mem-callout-ref", { x: r.x + 0.3, y: r.y + r.h - inkH(labelInk) - 0.1, w: r.w - 0.45, h: inkH(labelInk) }, [w.callout!.ref.toUpperCase()], labelInk, "left", "primary"),
        ];
      },
    } : null,
    statement: w.statement ? {
      id: "statement",
      h: (width) => wrapInk(c, sInk, w.statement, width - 0.5).length * inkH(sInk) + 0.36,
      draw: (r) => {
        const lines = wrapInk(c, sInk, w.statement, r.w - 0.5);
        return [
          fillBox("mem-statement-bg", r, { fill: "primary", fillOpacity: d.S.id === "clean-print" ? 0 : 0.07, stroke: "accent", strokePt: 0.75, radiusIn: 0.02 }),
          textNode("mem-statement", { x: r.x + 0.25, y: r.y + 0.18, w: r.w - 0.5, h: lines.length * inkH(sInk) }, lines, sInk, "center", "primary"),
        ];
      },
    } : null,
    word: w.word ? {
      id: "word",
      h: (width) => inkH(labelInk) + 0.12 + wrapInk(c, wordInk, `“${w.word}”`, width - 0.6).length * inkH(wordInk) + 0.42,
      draw: (r) => {
        const lines = wrapInk(c, wordInk, `“${w.word}”`, r.w - 0.6);
        return [
          fillBox("mem-word-bg", r, { fill: "primary", fillOpacity: 0.05, stroke: "primary", strokePt: 1, radiusIn: 0 }),
          deco(box("mem-word-inner", inset(r, 0.06), { stroke: "accent", strokePt: 0.4 })),
          textNode("mem-word-label", { x: r.x + 0.3, y: r.y + 0.18, w: r.w - 0.6, h: inkH(labelInk) }, [(w.wordMeta || "The word").toUpperCase()], labelInk, "center", "primary"),
          textNode("mem-word", { x: r.x + 0.3, y: r.y + 0.3 + inkH(labelInk), w: r.w - 0.6, h: lines.length * inkH(wordInk) }, lines, wordInk, "center", "text"),
        ];
      },
    } : null,
    reflection: w.reflection ? {
      id: "reflection",
      h: (width) => inkH(labelInk) + 0.1 + wrapInk(c, bodyInk, w.reflection, width - 0.5).length * inkH(bodyInk) + 0.36,
      draw: (r) => {
        const lines = wrapInk(c, bodyInk, w.reflection, r.w - 0.5);
        return [
          fillBox("mem-reflection-box", r, { stroke: "accent", strokePt: 1, fill: "accent", fillOpacity: 0.08, radiusIn: 0.08 }),
          textNode("mem-reflection-label", { x: r.x + 0.25, y: r.y + 0.15, w: r.w - 0.5, h: inkH(labelInk) }, ["REFLECTION"], labelInk, "left", "primary"),
          textNode("mem-reflection", { x: r.x + 0.25, y: r.y + 0.25 + inkH(labelInk), w: r.w - 0.5, h: lines.length * inkH(bodyInk) }, lines, bodyInk),
        ];
      },
    } : null,
  };
}

// ---------- Header ----------

type Header = { nodes: Z[]; bottom: number; /** room left beside a milestone (Year of Done). */ };

function header(c: Ctx, d: Design, w: Words, body: Rect, page: Rect, opts: { overlay?: Rect; noMilestone?: boolean } = {}): Header {
  const out: Z[] = [];
  const S = d.S;
  const center = d.align === "center";
  const al = center ? "center" : "left";
  const metaInk: Ink = { role: "date", size: sizeOf(c, "date"), lead: 1.3, caps: S.header !== "classic", tracking: S.header === "classic" ? 0.02 : 0.16 };
  const eyebrowInk: Ink = { role: "sectionHeading", size: Math.max(7.5, sizeOf(c, "label")), lead: 1.4, caps: true, tracking: 0.2 };
  const z = (id: string) => d.over(id)?.z ?? 0;
  let y = body.y;
  const x = body.x, width = body.w;
  const milestone = !opts.noMilestone && w.milestone && S.header !== "yearbook" ? w.milestone : "";
  const msInk0: Ink = { role: "pageTitle", size: sizeOf(c, "pageTitle") * 1.7, lead: 1, family: d.fonts.heading, tracking: -0.01 };
  const msFit = fitInk(c, msInk0, milestone || " ", width * 0.38 - 0.1, 1, Math.min(msInk0.size, sizeOf(c, "pageTitle") * 0.8));
  // Too long to stand beside the title in this column: it takes its own line(s) under the title instead.
  const stacked = !!milestone && (msFit.lines.length > 1 || widthOf(c, msFit.ink, milestone) > width * 0.38 - 0.1);
  const msInk = msFit.ink;
  const msW = milestone && !stacked ? Math.min(width * 0.38, widthOf(c, msInk, milestone) + 0.1) : 0;
  const titleW = width - (milestone && !stacked ? msW + 0.25 : 0);

  if (S.header === "yearbook") {
    // A color band across the top: the title in paper color, the milestone (a year) large at its right.
    const tInk0 = d.title(c, 1);
    const big: Ink = w.milestone ? fitInk(c, { ...msInk0, size: tInk0.size * 1.5 }, w.milestone, width * 0.4, 1, tInk0.size * 0.8).ink : { ...msInk0, size: tInk0.size * 1.5 };
    // Every word of the title prints: it shrinks to fit two lines, and keeps any extra line rather than dropping words.
    const { ink: tInk, lines } = fitInk(c, tInk0, w.title || "Memorial", width - 0.5 - (w.milestone ? widthOf(c, big, w.milestone) + 0.3 : 0), 2, Math.min(tInk0.size, 14));
    const bandH = Math.max(lines.length * inkH(tInk), w.milestone ? inkH(big) : 0) + 0.5 + (w.meta ? inkH(metaInk) : 0);
    const band = placed(d, "title", { x: page.x, y: body.y - 0.1, w: page.w, h: bandH });
    if (!hidden(d, "title")) {
      out.push({ n: fillBox("mem-band", band, { fill: "primary", fillOpacity: 1 }), z: z("title") - 1 });
      out.push({ n: { ...textNode("mem-title", { x: x + 0.05, y: band.y + 0.25, w: width - 0.5, h: lines.length * inkH(tInk) }, lines, tInk, "left", "background"), component: "PageHeader", semantic: "pageTitle" }, z: z("title") });
      if (w.meta) out.push({ n: textNode("mem-meta", { x: x + 0.05, y: band.y + 0.25 + lines.length * inkH(tInk), w: width - 0.5, h: inkH(metaInk) }, [w.meta.toUpperCase()], { ...metaInk, caps: true }, "left", "accent"), z: z("title") });
      if (w.milestone) out.push({ n: textNode("mem-milestone", { x: x + width - widthOf(c, big, w.milestone) - 0.05, y: band.y + (band.h - inkH(big)) / 2, w: widthOf(c, big, w.milestone) + 0.05, h: inkH(big) }, [w.milestone], big, "right", "accent"), z: z("milestone") });
    }
    return { nodes: out, bottom: band.y + band.h + 0.15 };
  }

  if (opts.overlay) {
    // Over a full-page picture: a paper band near the foot with the title and date.
    const { ink: tInk, lines } = fitInk(c, d.title(c, 1.05), w.title || "Memorial", Math.min(opts.overlay.w - 0.7, body.w) - 0.6, 2, 12);
    const capInk: Ink = { ...d.caption, size: Math.max(7, d.caption.size) };
    const cap = w.captions[0]?.trim() ? wrapInk(c, capInk, w.captions[0].trim(), Math.min(opts.overlay.w - 0.7, body.w) - 0.6) : [];
    const h = lines.length * inkH(tInk) + (w.meta ? inkH(metaInk) + 0.06 : 0) + (cap.length ? cap.length * inkH(capInk) + 0.08 : 0) + 0.5;
    // Kept inside the page's safe area (the picture itself may run to the edge).
    const bx = Math.max(opts.overlay.x + 0.35, body.x), bw = Math.min(opts.overlay.x + opts.overlay.w - 0.35, body.x + body.w) - bx;
    const band = placed(d, "title", { x: bx, y: Math.min(opts.overlay.y + opts.overlay.h - 0.35, body.y + body.h) - h, w: bw, h });
    if (!hidden(d, "title")) {
      out.push({ n: fillBox("mem-overlay", band, { fillHex: "#FFFFFF", fillOpacity: 0.88, radiusIn: 0.02 }), z: z("title") + 5 });
      out.push({ n: { ...textNode("mem-title", { x: band.x + 0.3, y: band.y + 0.22, w: band.w - 0.6, h: lines.length * inkH(tInk) }, lines, tInk, "center", "primary"), component: "PageHeader", semantic: "pageTitle" }, z: z("title") + 6 });
      if (w.meta) out.push({ n: textNode("mem-meta", { x: band.x + 0.3, y: band.y + 0.28 + lines.length * inkH(tInk), w: band.w - 0.6, h: inkH(metaInk) }, [w.meta], metaInk, "center", "mutedText"), z: z("title") + 6 });
      if (cap.length) out.push({ n: textNode("mem-cap-0", { x: band.x + 0.3, y: band.y + 0.36 + lines.length * inkH(tInk) + (w.meta ? inkH(metaInk) + 0.06 : 0), w: band.w - 0.6, h: cap.length * inkH(capInk) }, cap, capInk, "center", "mutedText"), z: z("title") + 6 });
    }
    return { nodes: out, bottom: body.y };
  }

  const eyebrow = S.header === "minimal" ? "" : w.eyebrow;
  if (eyebrow && !hidden(d, "eyebrow")) {
    const f = fitInk(c, eyebrowInk, eyebrow.toUpperCase(), titleW, 2, 6.5);
    const r = placed(d, "eyebrow", { x, y, w: titleW, h: f.lines.length * inkH(f.ink) });
    out.push({ n: textNode("mem-eyebrow", r, f.lines, f.ink, al, "accent"), z: z("eyebrow") });
    y += r.h + 0.06;
  }
  const scale = S.header === "oversized" ? 1.5 : S.header === "minimal" ? 0.8 : 1;
  const tInk = d.title(c, scale);
  // Editorial: the date first, as an eyebrow, then the headline.
  const metaFirst = (S.header === "editorial" || S.header === "eyebrow") && !!w.meta;
  if (metaFirst && !hidden(d, "meta")) {
    const r = placed(d, "meta", { x, y, w: titleW, h: inkH(metaInk) });
    out.push({ n: textNode("mem-meta", r, [w.meta.toUpperCase()], { ...metaInk, caps: true }, al, S.header === "eyebrow" ? "primary" : "mutedText"), z: z("meta") });
    if (S.header === "editorial") out.push({ n: deco(rule("mem-meta-rule", center ? x + width / 2 - 0.3 : x, y + inkH(metaInk) + 0.05, center ? x + width / 2 + 0.3 : x + 0.6, y + inkH(metaInk) + 0.05, { color: "accent", strokePt: 1.2 })), z: z("meta") });
    y += inkH(metaInk) + 0.18;
  }
  if (w.title && !hidden(d, "title")) {
    // Every word prints: the title shrinks to its line allowance, and keeps an extra line rather than drop words.
    const fit = fitInk(c, tInk, w.title, titleW, S.header === "oversized" || S.header === "editorial" ? 3 : 2, Math.min(tInk.size, 12));
    const lines = fit.lines;
    const h = lines.length * inkH(fit.ink);
    const r = placed(d, "title", { x, y, w: titleW, h });
    out.push({ n: { ...textNode("mem-title", r, lines, fit.ink, al, "primary"), component: "PageHeader", semantic: "pageTitle" }, z: z("title") });
    y += h + 0.08;
  }
  if (milestone && stacked && !hidden(d, "milestone")) {
    const f = fitInk(c, { ...msInk0, size: sizeOf(c, "pageTitle") * 1.2 }, milestone, width, 2, 8);
    const r = placed(d, "milestone", { x, y, w: width, h: f.lines.length * inkH(f.ink) });
    out.push({ n: textNode("mem-milestone", r, f.lines, f.ink, al, "accent"), z: z("milestone") });
    y += r.h + 0.06;
  } else if (milestone && !hidden(d, "milestone")) {
    const r = placed(d, "milestone", { x: x + width - msW, y: body.y, w: msW, h: inkH(msInk) });
    out.push({ n: textNode("mem-milestone", r, [milestone], msInk, "right", "accent"), z: z("milestone") });
    y = Math.max(y, body.y + inkH(msInk) + 0.05);
  }
  if (!metaFirst && w.meta && !hidden(d, "meta")) {
    const r = placed(d, "meta", { x, y: y + 0.04, w: width, h: inkH(metaInk) });
    out.push({ n: textNode("mem-meta", r, [S.header === "minimal" ? w.meta.toUpperCase() : w.meta], { ...metaInk, caps: S.header === "minimal" }, al, "mutedText"), z: z("meta") });
    y += inkH(metaInk) + 0.1;
  }
  if (!hidden(d, "ornament")) {
    const orn = ornamentRule(d, "mem-rule", x, y + 0.12, width, center);
    orn.forEach((n) => out.push({ n, z: z("ornament") }));
    y += orn.length ? 0.32 : 0.12;
  }
  return { nodes: out, bottom: y + 0.06 };
}

// ---------- First-page compositions (layouts × variations) ----------

type Plan = {
  nodes: Z[];
  cells: { i: number; rect: Rect }[];
  regions: Rect[];
  /** Drop cap on the first region (lines, width). */
  dropCap?: { lines: number; w: number };
  /** Pictures left for the continuation pages. */
  rest: number[];
  /** The whole page is the opening (an elegant spread's picture side): the story starts on the next page. */
  noStory?: boolean;
};

function row(x: number, y: number, w: number, h: number, n: number, gap = GAP): Rect[] {
  const cw = (w - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ x: x + i * (cw + gap), y, w: cw, h }));
}
function grid(x: number, y: number, w: number, h: number, n: number): Rect[] {
  const cols = n <= 2 ? n : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const ch = (h - GAP * (rows - 1)) / rows, cw = (w - GAP * (cols - 1)) / cols;
  return Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols);
    const left = x + (w - (inRow * cw + (inRow - 1) * GAP)) / 2;
    return { x: left + (i % cols) * (cw + GAP), y: y + r * (ch + GAP), w: cw, h: ch };
  });
}
/** An asymmetrical collage: a large picture and smaller ones around it, arranged by orientation. */
function asymmetric(x: number, y: number, w: number, h: number, n: number, aspects: number[]): Rect[] {
  if (n <= 1) return [{ x, y, w, h }];
  if (n === 2) {
    const a = (aspects[0] ?? 1) >= 1 ? 0.6 : 0.45;
    return [{ x, y, w: w * a - GAP / 2, h }, { x: x + w * a + GAP / 2, y: y + h * 0.18, w: w * (1 - a) - GAP / 2, h: h * 0.82 }];
  }
  const bigW = w * 0.56, rest = n - 1;
  const out: Rect[] = [{ x, y, w: bigW, h: h * (rest > 3 ? 0.62 : 1) }];
  const right = { x: x + bigW + GAP, w: w - bigW - GAP };
  const sideN = Math.min(rest, 3), below = rest - sideN;
  const sideH = (h * (rest > 3 ? 0.62 : 1) - GAP * (sideN - 1)) / sideN;
  for (let i = 0; i < sideN; i++) out.push({ x: right.x + (i % 2 ? 0.12 : 0), y: y + i * (sideH + GAP), w: right.w - 0.12, h: sideH });
  if (below) row(x, y + h * 0.62 + GAP, w, h * 0.38 - GAP, below).forEach((r) => out.push(r));
  return out;
}
/** Landscape pictures get wide cells, portrait ones tall cells (Victory Collage "mixed"). */
function mixed(x: number, y: number, w: number, h: number, n: number, aspects: number[]): Rect[] {
  const rows: number[][] = [];
  let cur: number[] = [], weight = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0.5, Math.min(2, aspects[i] ?? 1));
    cur.push(i);
    weight += a;
    if (weight >= 2.6 || i === n - 1) { rows.push(cur); cur = []; weight = 0; }
  }
  const rh = (h - GAP * (rows.length - 1)) / rows.length;
  const out: Rect[] = [];
  rows.forEach((r, k) => {
    const total = r.reduce((s, i) => s + Math.max(0.5, Math.min(2, aspects[i] ?? 1)), 0);
    let left = x;
    r.forEach((i) => {
      const cw = (w - GAP * (r.length - 1)) * (Math.max(0.5, Math.min(2, aspects[i] ?? 1)) / total);
      out[i] = { x: left, y: y + k * (rh + GAP), w: cw, h: rh };
      left += cw + GAP;
    });
  });
  return out;
}
/** Scrapbook: pictures offset from a grid, overlapping a little, like prints laid on a page. */
function scatter(x: number, y: number, w: number, h: number, n: number): Rect[] {
  return grid(x, y, w, h, n).map((r, i) => {
    const dx = [0.1, -0.12, 0.06, -0.06, 0.12, -0.1][i % 6], dy = [0.08, -0.05, 0.12, 0.02, -0.08, 0.1][i % 6];
    return { x: r.x + dx, y: r.y + dy, w: r.w * 0.94, h: r.h * 0.94 };
  });
}

function compose(c: Ctx, d: Design, w: Words, body: Rect, page: Rect, F: ReturnType<typeof features>): Plan {
  const n = w.photos;
  const variant = w.look.variant ?? "";
  const aspects = w.look.aspects ?? [];
  const nodes: Z[] = [];
  const cells: { i: number; rect: Rect }[] = [];
  const take = (rects: Rect[], from = 0) => rects.forEach((r, k) => cells.push({ i: from + k, rect: r }));
  const restFrom = (k: number) => Array.from({ length: Math.max(0, n - k) }, (_, i) => k + i);
  const head = (o: Parameters<typeof header>[5] = {}) => {
    const h = header(c, d, w, body, page, o);
    nodes.push(...h.nodes);
    return h.bottom;
  };
  const x = body.x, wd = body.w;
  const bottom = body.y + body.h;
  // Set-apart blocks are placed by each composition (or, if it doesn't, carved from its story regions afterwards).
  const L = w.design;

  if (L === "photo-celebration") {
    if (variant === "full-page" && n) {
      const full = { x: page.x, y: page.y, w: page.w, h: page.h };
      take([full]);
      head({ overlay: full });
      return { nodes, cells, regions: [], rest: restFrom(1), noStory: true };
    }
    let y = head();
    if (variant === "oversized") {
      const big0: Ink = { role: "pageTitle", size: sizeOf(c, "pageTitle") * 2.1, lead: 1, family: d.fonts.heading, italic: true, tracking: -0.01 };
      const fitted = fitInk(c, big0, w.milestone || w.statement || "Celebrate", wd, 2, sizeOf(c, "pageTitle"));
      const big = fitted.ink, lines = fitted.lines;
      nodes.push({ n: textNode("mem-celebrate", placed(d, "statement", { x, y, w: wd, h: lines.length * inkH(big) }), lines, big, "center", "accent"), z: d.over("statement")?.z ?? 0 });
      y += lines.length * inkH(big) + 0.15;
      const ph = (bottom - y) * 0.68;
      take(row(x + wd * 0.12, y, wd * 0.76, ph, Math.min(n, 1) || 0));
      return { nodes, cells, regions: [{ x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], rest: restFrom(1) };
    }
    if (variant === "three-collage" && n >= 2) {
      const ph = (bottom - y) * 0.7;
      const k = Math.min(3, n);
      take(k === 3 ? [{ x, y, w: wd * 0.6 - GAP / 2, h: ph }, { x: x + wd * 0.6 + GAP / 2, y, w: wd * 0.4 - GAP / 2, h: ph / 2 - GAP / 2 }, { x: x + wd * 0.6 + GAP / 2, y: y + ph / 2 + GAP / 2, w: wd * 0.4 - GAP / 2, h: ph / 2 - GAP / 2 }] : row(x, y, wd, ph, k));
      return { nodes, cells, regions: [{ x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], rest: restFrom(k) };
    }
    if (variant === "minimal") {
      const ph = (bottom - y) * 0.8;
      if (n) take([{ x: x + wd * 0.1, y, w: wd * 0.8, h: ph }]);
      return { nodes, cells, regions: [{ x: x + wd * 0.15, y: y + (n ? ph : 0) + GAP, w: wd * 0.7, h: bottom - y - (n ? ph : 0) - GAP }], rest: restFrom(1) };
    }
    // Two-image editorial spread (default): two tall pictures, the second lower, like facing prints.
    const ph = (bottom - y) * 0.7;
    const k = Math.min(n, 2);
    if (k === 2) take([{ x, y, w: wd * 0.5 - GAP / 2, h: ph - 0.3 }, { x: x + wd * 0.5 + GAP / 2, y: y + 0.3, w: wd * 0.5 - GAP / 2, h: ph - 0.3 }]);
    else if (k === 1) take([{ x: x + wd * 0.08, y, w: wd * 0.84, h: ph }]);
    return { nodes, cells, regions: [{ x, y: y + (k ? ph : 0) + GAP, w: wd, h: bottom - y - (k ? ph : 0) - GAP }], rest: restFrom(k) };
  }

  if (L === "full-testimony") {
    if (variant === "spread" && n) {
      const full = { x: page.x, y: page.y, w: page.w, h: page.h };
      take([full]);
      head({ overlay: full });
      return { nodes, cells, regions: [], rest: restFrom(1), noStory: true };
    }
    if (variant === "opening-image" && n) {
      // A wide opening picture across the top, the title beneath it.
      const ph = body.h * 0.42;
      take([{ x, y: body.y, w: wd, h: ph }]);
      const h = header(c, d, w, { ...body, y: body.y + ph + GAP, h: body.h - ph - GAP }, page);
      nodes.push(...h.nodes);
      return { nodes, cells, regions: [{ x, y: h.bottom, w: wd, h: bottom - h.bottom }], dropCap: d.dropCap ? { lines: 3, w: 0 } : undefined, rest: restFrom(1) };
    }
    const y = head();
    if (variant === "spacious") {
      const ph = n ? (bottom - y) * 0.34 : 0;
      if (n) take(row(x + wd * 0.18, y, wd * 0.64, ph, 1));
      return { nodes, cells, regions: [{ x: x + wd * 0.12, y: y + ph + (n ? GAP : 0), w: wd * 0.76, h: bottom - y - ph - (n ? GAP : 0) }], dropCap: d.dropCap ? { lines: 3, w: 0 } : undefined, rest: restFrom(1) };
    }
    // Magazine (default): a tall picture at the left, the story beside and below it.
    if (!n) return { nodes, cells, regions: [{ x, y, w: wd, h: bottom - y }], dropCap: d.dropCap ? { lines: 3, w: 0 } : undefined, rest: [] };
    const k = Math.min(n, 3);
    const pw = wd * 0.52, ph = (bottom - y) * 0.6;
    if (k === 1) take([{ x, y, w: pw, h: ph }]);
    else take([{ x, y, w: pw, h: ph * 0.64 - GAP / 2 }, ...row(x, y + ph * 0.64 + GAP / 2, pw, ph * 0.36 - GAP / 2, k - 1)]);
    return { nodes, cells, regions: [{ x: x + pw + GAP, y, w: wd - pw - GAP, h: ph }, { x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], dropCap: d.dropCap ? { lines: 3, w: 0 } : undefined, rest: restFrom(k) };
  }

  if (L === "provision-record") {
    let y = head();
    if (variant === "certificate" && n) {
      const ph = (bottom - y) * 0.5;
      take([{ x: x + wd * 0.14, y, w: wd * 0.72, h: ph }]);
      y += ph + GAP;
      return { nodes, cells, regions: [{ x, y, w: wd, h: bottom - y }], rest: restFrom(1) };
    }
    if (variant === "statement") {
      if (F.statement) {
        const h = F.statement.h(wd);
        const r = placed(d, "statement", { x, y, w: wd, h });
        F.statement.draw(r).forEach((nn) => nodes.push({ n: nn, z: d.over("statement")?.z ?? 0 }));
        F.statement = null;
        y += h + GAP;
      }
      const k = Math.min(n, 3);
      const ph = k ? (bottom - y) * 0.4 : 0;
      if (k) take(row(x, y, wd, ph, k));
      return { nodes, cells, regions: [{ x, y: y + ph + (k ? GAP : 0), w: wd, h: bottom - y - ph - (k ? GAP : 0) }], rest: restFrom(k) };
    }
    if (variant === "flexible") {
      const cw = n ? wd * 0.4 : 0;
      const k = Math.min(n, 3);
      const each = k ? (bottom - y - GAP * (k - 1)) / k : 0;
      take(Array.from({ length: k }, (_, i) => ({ x, y: y + i * (each + GAP), w: cw, h: each })));
      return { nodes, cells, regions: [{ x: x + cw + (n ? GAP : 0), y, w: wd - cw - (n ? GAP : 0), h: bottom - y }], rest: restFrom(k) };
    }
    // Documents (default): a large document with smaller screenshots tucked beside it.
    if (!n) return { nodes, cells, regions: [{ x, y, w: wd, h: bottom - y }], rest: [] };
    const k = Math.min(n, 3);
    const ph = (bottom - y) * 0.52;
    if (k === 1) take([{ x: x + wd * 0.1, y, w: wd * 0.8, h: ph }]);
    else take([{ x, y, w: wd * 0.6, h: ph }, ...Array.from({ length: k - 1 }, (_, i) => ({ x: x + wd * 0.6 + GAP, y: y + i * ((ph + GAP) / (k - 1)) + (k === 2 ? ph * 0.15 : 0), w: wd * 0.4 - GAP, h: (k === 2 ? ph * 0.7 : (ph - GAP) / 2) }))]);
    return { nodes, cells, regions: [{ x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], rest: restFrom(k) };
  }

  if (L === "year-of-done") {
    if (variant === "asymmetric" || !variant) {
      // An oversized year beside the title, then an asymmetrical collage.
      const y = head({ noMilestone: true });
      let top = y;
      if (w.milestone && d.S.header !== "yearbook") {
        const big = fitInk(c, { role: "pageTitle", size: sizeOf(c, "pageTitle") * 2.6, lead: 0.95, family: d.fonts.heading, tracking: -0.02 }, w.milestone, wd, 1, sizeOf(c, "pageTitle")).ink;
        // A full line box plus room for old-style figures, whose 3, 5, 7 and 9 drop below the line.
        const r = placed(d, "milestone", { x, y: top, w: wd, h: inkH(big) });
        nodes.push({ n: textNode("mem-milestone", r, [w.milestone], big, d.align === "center" ? "center" : "left", "accent"), z: d.over("milestone")?.z ?? -1 });
        top += inkH(big) + Math.max(0.12, big.size / 72 * 0.25);
      }
      const ph = (bottom - top) * 0.66;
      take(asymmetric(x, top, wd, ph, n, aspects));
      return { nodes, cells, regions: [{ x, y: top + ph + GAP, w: wd, h: bottom - top - ph - GAP }], rest: [] };
    }
    const y = head();
    if (variant === "mosaic") {
      const ph = (bottom - y) * 0.66;
      const rects = n <= 1 ? [{ x, y, w: wd, h: ph }] : [{ x, y, w: wd * 0.5, h: ph }, ...grid(x + wd * 0.5 + GAP, y, wd * 0.5 - GAP, ph, n - 1)];
      take(rects);
      return { nodes, cells, regions: [{ x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], rest: [] };
    }
    if (variant === "declaration" && F.statement) {
      const ph = (bottom - y) * 0.56;
      take(grid(x, y, wd, ph, n));
      const h = F.statement.h(wd);
      F.statement.draw(placed(d, "statement", { x, y: y + ph + GAP, w: wd, h })).forEach((nn) => nodes.push({ n: nn, z: d.over("statement")?.z ?? 0 }));
      F.statement = null;
      return { nodes, cells, regions: [{ x, y: y + ph + GAP * 2 + h, w: wd, h: bottom - y - ph - GAP * 2 - h }], rest: [] };
    }
    const ph = (bottom - y) * 0.62;
    take(grid(x, y, wd, ph, n));
    return { nodes, cells, regions: [{ x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], rest: [] };
  }

  if (L === "long-form" || (L === "god-spoke-it" && variant === "image-story")) {
    const y = head();
    const dc = d.dropCap ? { lines: 3, w: 0 } : undefined;
    if (L === "long-form" && variant === "columns") {
      const cw = (wd - GAP * 1.5) / 2;
      const ph = n ? (bottom - y) * 0.36 : 0;
      if (n) take([{ x, y, w: wd, h: ph }]);
      const top = y + ph + (n ? GAP : 0);
      return { nodes, cells, regions: [{ x, y: top, w: cw, h: bottom - top }, { x: x + cw + GAP * 1.5, y: top, w: cw, h: bottom - top }], dropCap: dc, rest: restFrom(1) };
    }
    if (L === "long-form" && variant === "within" && n) {
      // The picture sits inside the story: a few lines, the picture across the column, then the story continues.
      const lead = lineH(c, "body") * 6;
      const ph = Math.min((bottom - y) * 0.38, wd * 0.5);
      take([{ x: x + wd * 0.08, y: y + lead + GAP, w: wd * 0.84, h: ph }]);
      return { nodes, cells, regions: [{ x, y, w: wd, h: lead }, { x, y: y + lead + ph + GAP * 2, w: wd, h: bottom - y - lead - ph - GAP * 2 }], dropCap: dc, rest: restFrom(1) };
    }
    if (L === "long-form" && variant === "text") return { nodes, cells, regions: [{ x: x + wd * 0.06, y, w: wd * 0.88, h: bottom - y }], dropCap: d.dropCap === false ? undefined : { lines: 3, w: 0 }, rest: restFrom(0) };
    if (!n) return { nodes, cells, regions: [{ x, y, w: wd, h: bottom - y }], dropCap: dc, rest: [] };
    const pw = wd * 0.44, ph = Math.min((bottom - y) * 0.52, pw * 1.35);
    take([{ x, y, w: pw, h: ph }]);
    return { nodes, cells, regions: [{ x: x + pw + GAP, y, w: wd - pw - GAP, h: ph }, { x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], dropCap: dc, rest: restFrom(1) };
  }

  if (L === "god-spoke-it") {
    let y = head();
    if (variant === "timeline") {
      // Received → fulfilled: a gold line down the left with the two moments on it.
      const rail = x + 0.12;
      const parts = [w.wordMeta || "", w.word ? `“${w.word}”` : ""].filter(Boolean);
      const labelInk: Ink = { role: "sectionHeading", size: Math.max(7.5, sizeOf(c, "label")), lead: 1.4, caps: true };
      const wInk: Ink = { role: "body", size: sizeOf(c, "body") * 1.05, lead: 1.5, italic: true };
      const lines = w.word ? wrapInk(c, wInk, `“${w.word}”`, wd - 0.5) : [];
      const h = (parts.length ? inkH(labelInk) + 0.1 : 0) + lines.length * inkH(wInk) + 0.25;
      if (w.word) {
        nodes.push({ n: deco(rule("mem-rail", rail, y, rail, y + h + 0.6, { color: "accent", strokePt: 1.4 })), z: 0 });
        nodes.push({ n: { type: "circle", id: "mem-dot-1", component: "Text", rect: { x: rail - 0.06, y: y + 0.02, w: 0.12, h: 0.12 }, functional: false, fill: "accent" }, z: 0 });
        if (w.wordMeta) nodes.push({ n: textNode("mem-word-label", { x: x + 0.4, y, w: wd - 0.5, h: inkH(labelInk) }, [w.wordMeta.toUpperCase()], labelInk, "left", "primary"), z: 0 });
        nodes.push({ n: textNode("mem-word", { x: x + 0.4, y: y + inkH(labelInk) + 0.1, w: wd - 0.5, h: lines.length * inkH(wInk) }, lines, wInk, "left", "text"), z: 0 });
        F.word = null;
        y += h + 0.3;
        nodes.push({ n: { type: "circle", id: "mem-dot-2", component: "Text", rect: { x: rail - 0.06, y: y + 0.2, w: 0.12, h: 0.12 }, functional: false, fill: "primary" }, z: 0 });
        y += 0.45;
      }
      const k = Math.min(n, 1);
      const ph = k ? Math.min((bottom - y) * 0.4, 2.6) : 0;
      if (k) take([{ x: x + wd * 0.55, y, w: wd * 0.45, h: ph }]);
      return { nodes, cells, regions: k ? [{ x, y, w: wd * 0.55 - GAP, h: ph }, { x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }] : [{ x, y, w: wd, h: bottom - y }], rest: restFrom(k) };
    }
    // The original word set apart at the top (default).
    if (F.word) {
      const h = F.word.h(wd * 0.9);
      F.word.draw(placed(d, "word", { x: x + wd * 0.05, y, w: wd * 0.9, h })).forEach((nn) => nodes.push({ n: nn, z: d.over("word")?.z ?? 0 }));
      F.word = null;
      y += h + GAP;
    }
    const k = Math.min(n, 1);
    const pw = wd * 0.4, ph = k ? Math.min((bottom - y) * 0.45, pw * 1.3) : 0;
    if (k) take([{ x: x + wd - pw, y, w: pw, h: ph }]);
    return { nodes, cells, regions: k ? [{ x, y, w: wd - pw - GAP, h: ph }, { x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }] : [{ x, y, w: wd, h: bottom - y }], rest: restFrom(k) };
  }

  if (L === "it-is-finished") {
    const y0 = body.y;
    if (variant === "side" && n) {
      const pw = wd * 0.46;
      take([{ x, y: y0, w: pw, h: body.h * 0.62 }]);
      const h = header(c, d, w, { x: x + pw + GAP, y: y0, w: wd - pw - GAP, h: body.h }, page);
      nodes.push(...h.nodes);
      return { nodes, cells, regions: [{ x: x + pw + GAP, y: h.bottom, w: wd - pw - GAP, h: y0 + body.h * 0.62 - h.bottom }, { x, y: y0 + body.h * 0.62 + GAP, w: wd, h: body.h * 0.38 - GAP }], rest: restFrom(1) };
    }
    const y = head();
    if (variant === "before-after" && n >= 2) {
      const ph = (bottom - y) * 0.55;
      take(row(x, y, wd, ph, 2));
      return { nodes, cells, regions: [{ x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], rest: restFrom(2) };
    }
    const ph = n ? (bottom - y) * 0.62 : 0, pw = n ? Math.min(wd * 0.62, ph * 0.72) : 0;
    if (n) take([{ x: x + (wd - pw) / 2, y, w: pw, h: ph }]);
    return { nodes, cells, regions: [{ x, y: y + ph + (n ? GAP : 0), w: wd, h: bottom - y - ph - (n ? GAP : 0) }], rest: restFrom(1) };
  }

  // Victory Collage
  const y = head();
  const ph = (bottom - y) * 0.7;
  if (variant === "grid") take(grid(x, y, wd, ph, n));
  else if (variant === "mixed") take(mixed(x, y, wd, ph, n, aspects));
  else if (variant === "hero") take(n <= 1 ? [{ x, y, w: wd, h: ph }] : [{ x, y, w: wd, h: ph * 0.55 }, ...grid(x, y + ph * 0.55 + GAP, wd, ph * 0.45 - GAP, n - 1)]);
  else take(scatter(x, y, wd, ph, n));
  return { nodes, cells, regions: [{ x, y: y + ph + GAP, w: wd, h: bottom - y - ph - GAP }], rest: [] };
}

/** Set-apart blocks the composition didn't place: carved from the story's last region (quote mid-way, the others at its foot). */
function carve(c: Ctx, d: Design, plan: Plan, F: ReturnType<typeof features>): Z[] {
  const out: Z[] = [];
  const order: (keyof typeof F)[] = ["word", "statement", "reflection", "callout", "quote"];
  for (const key of order) {
    const f = F[key];
    if (!f || hidden(d, key)) continue;
    const last = plan.regions[plan.regions.length - 1];
    if (!last) break;
    const h = f.h(last.w);
    const minStory = lineH(c, "body") * 4;
    if (last.h - h - GAP < minStory) continue; // no room on this page: it goes to the continuation (below)
    let r: Rect;
    if (key === "quote") {
      // Mid-way through the story: the region splits around it.
      const top = Math.max(lineH(c, "body") * 3, (last.h - h) * 0.45);
      r = { x: last.x, y: last.y + top, w: last.w, h };
      plan.regions.splice(plan.regions.length - 1, 1, { ...last, h: top - GAP / 2 }, { ...last, y: last.y + top + h + GAP / 2, h: last.h - top - h - GAP / 2 });
    } else if (key === "word" || key === "statement") {
      r = { x: last.x, y: last.y, w: last.w, h };
      plan.regions[plan.regions.length - 1] = { ...last, y: last.y + h + GAP, h: last.h - h - GAP };
    } else {
      r = { x: last.x, y: last.y + last.h - h, w: last.w, h };
      plan.regions[plan.regions.length - 1] = { ...last, h: last.h - h - GAP };
    }
    f.draw(placed(d, key, r)).forEach((n) => out.push({ n, z: d.over(key)?.z ?? 0 }));
    F[key] = null;
  }
  return out;
}

/** A node moved down (or up) by dy inches. */
function shiftNode<T extends LayoutNode>(n: T, dy: number): T {
  const m = { ...n, rect: { ...n.rect, y: n.rect.y + dy } } as T & { y1?: number; y2?: number; ys?: number[] };
  if (n.type === "rule") { m.y1 = (m.y1 ?? 0) + dy; m.y2 = (m.y2 ?? 0) + dy; }
  if (n.type === "dots" && m.ys) m.ys = m.ys.map((y) => y + dy);
  return m;
}

// ---------- The story's flow ----------

type Para = { words: string[]; role: TypographyRole; keep?: boolean };
type Line = { text: string; role: TypographyRole; gapBefore: number; indent: number; para: number; first: boolean; last: boolean };
type Region = { rect: Rect; dropCap?: { lines: number; w: number } };

/** Paragraphs: a short line in capitals is a heading (kept with what follows); the scriptures block stays together. */
function paragraphs(story: string): Para[] {
  return story.split("\n").map((p) => p.trim()).filter(Boolean).map((p) => {
    const heading = p.length < 60 && /[A-Z]/.test(p) && p === p.toUpperCase();
    return { words: p.split(/\s+/), role: heading ? "subheading" : "body", keep: heading };
  });
}

type FlowOpts = { paraGap: number; limits?: Map<number, number> };
type Placed = { region: Rect; lines: Line[]; dropCap?: { lines: number; w: number } };

function flow(c: Ctx, paras: Para[], first: Region[], cont: (page: number) => Region[], maxPages: number, o: FlowOpts): Placed[][] {
  const m = getLayoutMeasurer().measure;
  let pi = 0, wi = 0;
  const done = () => pi >= paras.length;
  const fill = (reg: Region, limit?: number): Line[] => {
    const lines: Line[] = [];
    const states: [number, number, number][] = [];
    let used = 0;
    const cap = limit ?? reg.rect.h;
    while (!done()) {
      const p = paras[pi], st = styleForRole(c.typography, p.role), lh = lineH(c, p.role);
      const gap = wi === 0 && lines.length ? lineH(c, "body") * o.paraGap : 0;
      if (used + gap + lh > cap + 1e-6) break;
      states.push([pi, wi, used]);
      const indent = reg.dropCap && lines.length < reg.dropCap.lines && pi === 0 ? reg.dropCap.w : 0;
      const width = reg.rect.w - indent;
      const firstLine = wi === 0;
      let line = "";
      while (wi < p.words.length) {
        const next = line ? `${line} ${p.words[wi]}` : p.words[wi];
        if (line && m(next, st) > width) break;
        line = next;
        wi++;
      }
      const last = wi >= p.words.length;
      lines.push({ text: line, role: p.role, gapBefore: gap, indent, para: pi, first: firstLine, last });
      used += gap + lh;
      if (last) { pi++; wi = 0; }
    }
    if (done() || !lines.length) return lines;
    const back = () => { const s = states.pop()!; lines.pop(); pi = s[0]; wi = s[1]; };
    // A heading is never the last thing in a column.
    while (lines.length > 1 && paras[lines[lines.length - 1].para].keep) back();
    // Orphan: the first line of a paragraph alone at the foot goes on with its paragraph.
    const l = lines[lines.length - 1];
    if (lines.length > 1 && l.first && !l.last) back();
    else if (lines.length > 2 && !l.last && wi > 0) {
      // Widow: if only a line of this paragraph would carry over, carry two.
      const p = paras[pi], st = styleForRole(c.typography, p.role);
      if (m(p.words.slice(wi).join(" "), st) <= reg.rect.w) {
        const inPara = lines.filter((x) => x.para === l.para).length;
        back();
        if (inPara === 2 && lines.length > 1) back();
      }
    }
    return lines;
  };
  const pages: Placed[][] = [first.map((r, j) => ({ region: r.rect, dropCap: r.dropCap, lines: fill(r, j === first.length - 1 ? o.limits?.get(0) : undefined) }))];
  while (!done() && pages.length < maxPages) {
    const k = pages.length;
    const regs = cont(k);
    const placed = regs.map((r, j) => ({ region: r.rect, lines: fill(r, j === regs.length - 1 ? o.limits?.get(k) : undefined) }));
    pages.push(placed);
    if (!placed.some((p) => p.lines.length)) break;
  }
  return pages;
}

const linesOn = (p: Placed[]) => p.reduce((s, r) => s + r.lines.length, 0);
const usedOn = (c: Ctx, r: Placed) => r.lines.reduce((s, l) => s + l.gapBefore + lineH(c, l.role), 0);

/**
 * Flow with balancing: a last page holding only a few lines takes some from the page before it (two continuation
 * pages are evened out), so no page carries two lines at its top and nothing else. Never shrinks the type.
 */
function balancedFlow(c: Ctx, paras: Para[], first: Region[], cont: (page: number) => Region[], maxPages: number, o: FlowOpts): Placed[][] {
  let pages = flow(c, paras, first, cont, maxPages, o);
  const MIN = 6;
  const n = pages.length;
  if (n < 2) return pages;
  const lastLines = linesOn(pages[n - 1]);
  if (lastLines === 0 || lastLines >= MIN) return pages;
  const prev = pages[n - 2];
  if (!prev?.length) return pages;
  const prevLast = prev[prev.length - 1];
  const prevLines = prevLast.lines.length;
  const lh = lineH(c, "body");
  // Two continuation pages: about half each. The first page and one continuation: at least MIN on the last.
  const move = n - 2 >= 1 ? Math.floor((prevLines - lastLines) / 2) : Math.min(MIN - lastLines, Math.max(0, prevLines - 4));
  if (move <= 0) return pages;
  const limit = usedOn(c, prevLast) - move * lh + lh * 0.2;
  const tried = flow(c, paras, first, cont, maxPages, { ...o, limits: new Map([[n - 2, limit]]) });
  if (tried.length === n) pages = tried;
  return pages;
}

/** The whole text that flows: the story (with its dated updates), then the approved scripture references. */
const flowingText = (w: Words) => [w.story.trim(), w.scriptures ? `SCRIPTURES\n${w.scriptures}` : ""].filter(Boolean).join("\n\n");

// ---------- Planning the whole memorial (shared by page counting and drawing) ----------

type Ctx2 = Pick<LayoutContext, "typography" | "options" | "spacing"> & { pages: LayoutContext["pages"]; wording?: LayoutContext["wording"]; pageNumbers?: number[] };

function contRegions(ctx: Ctx2, w: Words, pageIndex: number, rest: number[], restStart: boolean): { regions: Region[]; cells: { i: number; rect: Rect }[] } {
  const g = ctx.pages[Math.min(pageIndex, ctx.pages.length - 1)];
  const frame = pageFrame(ctx as LayoutContext, Math.min(pageIndex, ctx.pages.length - 1), { headerH: 0, headerRule: false });
  const b = frame.body;
  void g;
  const quiet = w.look.continuation === "quiet";
  const headH = quiet ? 0.35 : lineH(ctx, "date") + 0.32;
  let top = b.y + headH;
  const cells: { i: number; rect: Rect }[] = [];
  if (restStart && rest.length) {
    // Pictures that didn't fit the first page open the first continuation page.
    const ph = Math.min(b.h * 0.36, 3.2);
    row(b.x, top, b.w, ph, Math.min(rest.length, 3)).forEach((r, k) => cells.push({ i: rest[k], rect: r }));
    top += ph + GAP;
  }
  const h = b.y + b.h - top;
  if (w.look.continuation === "columns") {
    const cw = (b.w - GAP * 1.5) / 2;
    return { regions: [{ rect: { x: b.x, y: top, w: cw, h } }, { rect: { x: b.x + cw + GAP * 1.5, y: top, w: cw, h } }], cells };
  }
  return { regions: [{ rect: { x: b.x, y: top, w: b.w, h } }], cells };
}

function planAll(ctx: Ctx2, w: Words, maxPages: number) {
  const d = designOf(ctx, w.look);
  const frame = pageFrame(ctx as LayoutContext, 0, { headerH: 0, headerRule: false });
  const g = ctx.pages[0];
  const page: Rect = { x: 0, y: 0, w: g.trimWidthIn, h: g.trimHeightIn };
  const F = features(ctx, d, w);
  const plan = compose(ctx, d, w, frame.body, page, F);
  const carved = plan.noStory ? [] : carve(ctx, d, plan, F);
  // Blocks that found no room on the first page lead the story's continuation (never dropped).
  const leftovers = (["word", "statement", "reflection", "callout", "quote"] as const).filter((k) => F[k] && !hidden(d, k)).map((k) => F[k]!);
  // A drop cap: the first letter set three lines deep at the heading font.
  const capInk: Ink = { role: "pageTitle", size: lineH(ctx, "body") * 72 * 2.75 / 1.05, lead: 1, family: d.fonts.heading, tracking: 0 };
  const paras = paragraphs(flowingText(w));
  const canCap = !!plan.dropCap && !plan.noStory && paras[0]?.role === "body" && /^[A-Za-z0-9]/.test(paras[0].words[0] ?? "");
  const capLetter = canCap ? paras[0].words[0][0] : "";
  if (canCap) {
    paras[0] = { ...paras[0], words: [paras[0].words[0].slice(1), ...paras[0].words.slice(1)].filter((x, i) => i > 0 || x.length > 0) };
    if (paras[0].words[0] === undefined) paras[0].words = [""];
  }
  const capW = canCap ? widthOf(ctx, capInk, capLetter) + 0.08 : 0;
  const firstRegions: Region[] = plan.regions.map((r, i) => ({ rect: placed(d, "story", r), ...(i === 0 && canCap ? { dropCap: { lines: plan.dropCap!.lines, w: capW } } : {}) }));
  const contCells = new Map<number, { i: number; rect: Rect }[]>();
  const cont = (k: number) => {
    const r = contRegions(ctx, w, k, plan.rest, k === 1);
    contCells.set(k, r.cells);
    return r.regions;
  };
  const pages = balancedFlow(ctx, paras, plan.noStory ? [] : firstRegions, cont, maxPages, { paraGap: d.paraGap });
  // Pictures not placed yet and no continuation page to carry them: one page of their own.
  if (plan.rest.length && pages.length === 1) {
    cont(1);
    pages.push([]);
  }
  return { d, plan, carved, leftovers, pages, contCells, cap: canCap ? { letter: capLetter, ink: capInk, w: capW } : null, page };
}

export function memorialPages(ctx: FitContext): number {
  const w = wordsOf(ctx.module);
  const lctx = probeContext(ctx, 2);
  const leftovers = planAll(lctx, w, 40);
  return Math.max(1, leftovers.pages.length + (leftovers.leftovers.length && leftovers.pages.length === 1 ? 1 : 0));
}

// ---------- Drawing ----------

function elementNodes(c: Ctx, d: Design, els: PageElement[] | undefined): Z[] {
  return (els ?? []).map((e): Z[] => {
    const r = { x: e.x, y: e.y, w: e.w, h: e.h };
    const z = e.z ?? 1;
    const color = (e.color ?? "text") as ColorToken;
    switch (e.kind) {
      case "sprig": return [{ n: { ...textNode(`mem-el-${e.id}`, r, [""], { role: "accent", size: 10, lead: 1 }), glyph: "sprig", color: "accent", functional: false }, z }];
      case "tape": return [{ n: fillBox(`mem-el-${e.id}`, r, { fill: "decorHighlight", fillOpacity: 0.75, radiusIn: 0.01 }), z }];
      case "rule": return [{ n: deco(rule(`mem-el-${e.id}`, r.x, r.y + r.h / 2, r.x + r.w, r.y + r.h / 2, { color: "accent", strokePt: 0.8 })), z }];
      case "box": return [{ n: fillBox(`mem-el-${e.id}`, r, { stroke: "accent", strokePt: 0.75, fill: "accent", fillOpacity: 0.06, radiusIn: 0.04 }), z }];
      case "corner": return [
        { n: deco(rule(`mem-el-${e.id}-h`, r.x, r.y, r.x + r.w, r.y, { color: "accent", strokePt: 0.8 })), z },
        { n: deco(rule(`mem-el-${e.id}-v`, r.x, r.y, r.x, r.y + r.h, { color: "accent", strokePt: 0.8 })), z },
      ];
      default: {
        const k: Ink = e.font === "heading" ? { role: "pageTitle", size: e.sizePt ?? sizeOf(c, "pageTitle") * 0.7, lead: 1.2, family: d.fonts.heading }
          : e.font === "script" ? { role: "accent", size: e.sizePt ?? 18, lead: 1.2, family: d.fonts.script, italic: false }
          : e.font === "caption" ? { ...d.caption, size: e.sizePt ?? d.caption.size }
          : { role: "body", size: e.sizePt ?? sizeOf(c, "body"), lead: leadOf(c, "body"), italic: e.kind === "quote" };
        const lines = wrapInk(c, k, e.kind === "quote" ? `“${e.text ?? ""}”` : (e.text ?? ""), r.w);
        return [{ n: textNode(`mem-el-${e.id}`, { ...r, h: Math.max(r.h, lines.length * inkH(k)) }, lines, k, e.align ?? "left", color), z }];
      }
    }
  }).flat();
}

export function solveMemorial(ctx: LayoutContext): SolvedPage[] {
  const w = wordsOf(ctx.module);
  const all = planAll(ctx, w, ctx.pages.length);
  const { d, plan, pages: flowed } = all;
  const out: SolvedPage[] = [];
  const contHead = (pi: number, body: Rect): LayoutNode[] => {
    if (w.look.continuation === "quiet") return ornamentRule(d, `mem-cont-orn-${pi}`, body.x, body.y + 0.12, body.w, true);
    const ink: Ink = { role: "date", size: sizeOf(ctx, "date") * 0.95, lead: 1.3, caps: true, tracking: 0.14 };
    return [
      textNode("mem-cont", { x: body.x, y: body.y, w: body.w, h: inkH(ink) }, [`${w.title || "Memorial"} · continued`.toUpperCase()], ink, d.align === "center" ? "center" : "left", "mutedText"),
      deco(rule("mem-cont-rule", body.x, body.y + inkH(ink) + 0.1, body.x + body.w, body.y + inkH(ink) + 0.1, { color: d.S.rule === "none" ? "line" : "accent", strokePt: 0.5 })),
    ];
  };

  ctx.pages.forEach((g, pi) => {
    const frame = pageFrame(ctx, pi, { headerH: 0, headerRule: false });
    const body = frame.body;
    const z: Z[] = [];
    const diagnostics = [...frame.diagnostics];
    const avoid: Rect[] = [];
    if (pi === 0) {
      z.push(...plan.nodes, ...all.carved);
      plan.cells.forEach(({ i, rect }) => {
        // A picture to the page's edges: its caption prints in the title band (inside the safe area), not at the edge.
        const bleed = rect.w >= body.w + 0.5 && rect.h >= body.h + 0.5;
        drawPhoto(ctx, d, i, rect, bleed ? "" : w.captions[i], z);
        avoid.push(placed(d, `photo-${i}`, rect));
      });
      if (all.cap && flowed[0]?.[0]?.lines.length) {
        const r0 = flowed[0][0].region;
        const k = all.cap.ink;
        if (!hidden(d, "dropcap")) z.push({ n: textNode("mem-dropcap", { x: r0.x, y: r0.y - 0.04, w: all.cap.w, h: inkH(k) }, [all.cap.letter], k, "left", "primary"), z: 0 });
      }
      z.push(...elementNodes(ctx, d, w.look.elements));
    } else {
      contHead(pi, body).forEach((n) => z.push({ n, z: 0 }));
      (all.contCells.get(pi) ?? []).forEach(({ i, rect }) => {
        drawPhoto(ctx, d, i, rect, w.captions[i], z);
        avoid.push(rect);
      });
    }
    // The story: one text node per line, at the body size (never shrunk).
    const regions = flowed[pi] ?? [];
    let lastY = body.y;
    regions.forEach(({ region, lines }, k) => {
      let y = region.y;
      lines.forEach((l, j) => {
        y += l.gapBefore;
        const role = l.role;
        const ink: Ink = { role, size: sizeOf(ctx, role), lead: leadOf(ctx, role) };
        z.push({ n: textNode(`mem-story-${k}-${j}`, { x: region.x + l.indent, y, w: region.w - l.indent, h: lineH(ctx, role) }, [l.text], ink, "left", role === "subheading" ? "primary" : undefined), z: 0 });
        y += lineH(ctx, role);
      });
      lastY = Math.max(lastY, y);
    });
    // A short story on a one-page memorial: set-apart blocks carved below it follow the story instead of sitting at the
    // foot of the page with a gap above them (unless the person moved them in the page designer).
    if (pi === 0 && ctx.pages.length === 1 && all.carved.length && !(w.look.overrides ?? []).some((o) => ["quote", "callout", "statement", "word", "reflection"].includes(o.id))) {
      const carvedIds = new Set(all.carved.map((x) => x.n.id));
      const top = Math.min(...all.carved.map((x) => x.n.rect.y));
      const storyBelow = z.some((x) => x.n.id.startsWith("mem-story") && x.n.rect.y >= top - 1e-6);
      if (!storyBelow) {
        const left = Math.min(...all.carved.map((x) => x.n.rect.x)), right = Math.max(...all.carved.map((x) => x.n.rect.x + x.n.rect.w));
        const above = z.filter((x) => !carvedIds.has(x.n.id) && x.n.rect.y < top && x.n.rect.x < right && x.n.rect.x + x.n.rect.w > left && x.n.type !== "dots");
        const floor = Math.max(lastY, ...above.map((x) => x.n.rect.y + x.n.rect.h)) + GAP * 1.5;
        const dy = floor - top;
        if (dy < -0.4) for (const x of z) if (carvedIds.has(x.n.id)) x.n = shiftNode(x.n, dy);
      }
    }
    // The last page: blocks that found no room on the first page, then a closing ornament where there is space.
    if (pi === ctx.pages.length - 1) {
      let y = lastY + GAP;
      if (pi > 0 || !regions.length) {
        for (const f of all.leftovers) {
          const h = f.h(body.w);
          if (y + h > body.y + body.h + 1e-6) {
            diagnostics.push({ severity: "warning", rule: "min-writing-area", componentId: `mem-${f.id}`, message: "A set-apart block has no room left on this memorial's pages." });
            continue;
          }
          f.draw({ x: body.x, y, w: body.w, h }).forEach((n) => z.push({ n, z: 0 }));
          y += h + GAP;
        }
      }
      if (regions.length && pi > 0 && body.y + body.h - y > 0.8) ornamentRule(d, "mem-close", body.x, y + 0.2, body.w, true).forEach((n) => z.push({ n, z: 0 }));
    }
    // Texture first (under everything), the rest in layer order.
    const nodes: LayoutNode[] = [...frame.nodes, ...texture(d, body, avoid), ...z.map((x, k) => ({ ...x, k })).sort((a, b) => a.z - b.z || a.k - b.k).map((x) => x.n)];
    if (pi === ctx.pages.length - 1 && flowed.length > ctx.pages.length) diagnostics.push({ severity: "warning", rule: "min-writing-area", componentId: "mem-story", message: "The story is longer than its pages: some of it is not shown." });
    void g;
    const metrics: LayoutMetric[] = [{ label: "Story lines on this page", value: regions.reduce((n, r) => n + r.lines.length, 0), unit: "count", provenance: { geometryClass: "user-design", basis: "body size, never shrunk" } }];
    out.push({ nodes, diagnostics, metrics, regions: { mainContent: body } });
  });
  return out;
}

export const memorialPage: LayoutDefinition = {
  id: "memorial-page",
  label: "Memorial page (REMEMBER)",
  family: "journal",
  description: "A memorial entry in its design style and layout variation: title, date, framed pictures, the story (continued on designed pages when long), set-apart reflection, quote and scripture.",
  pages: 1,
  period: "none",
  capability: {
    supportedProductTypes: ["custom", "journal"],
    supportsPatterns: ["blank"],
    supportsLineStyle: false,
    supportsSidebar: false,
    supportsDatePlacement: false,
    supportsSectionsPerDay: false,
    supportsWritingRows: false,
    supportsPageNumbers: true,
    supportsFooter: true,
    requiresCalendar: false,
    usesWeekStart: false,
    wordingKeys: [],
    repeats: ["once", "count"],
    defaultRepeat: "once",
  },
  fit: minimumAreaFit(3.5, 5, "Memorial page"),
  flowPages: memorialPages,
  solve: solveMemorial,
};

// Shared with the book pages layout (bookPages.ts).
export { sizeOf, lineH, leadOf, GAP, designOf, drawPhoto, header, ornamentRule, texture, textNode, wrapInk, fitInk, inkH, parseLook, grid, scatter, row, fillBox, deco, type Ink, type Z, type Design };
