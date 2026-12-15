/**
 * MEMORIAL PAGE (REMEMBER) — one memorial entry laid out as an editorial keepsake page, in one of eight designs
 * (engines/remember/model.ts MEMORIAL_LAYOUTS), inspired by the page types of Sydni's own Memorial Book.
 *
 *   header    the title (Page Title), then the date and categories (small), then a thin accent rule;
 *   pictures  photo slots `mem-photo-<n>` (group nodes): each picture is placed into its slot by the artwork
 *             engine (placement.slot), cropped / fitted as chosen, with a thin frame and an optional caption;
 *   story     the story at the body size, never shrunk: what doesn't fit continues on continuation pages
 *             (flowPages), each headed "<title> (continued)";
 *   extras    a set-apart reflection box (God Spoke It) and the approved scripture references, after the story.
 *
 * The page's words and choices come from its module's blocks: "title", "meta", "story", "reflection",
 * "scriptures", "design" (label = design id, weight = number of pictures) and "cap-<n>" (captions).
 */
import { getLayoutMeasurer, styleForRole } from "../../engines/typography/textMeasure";
import type { LayoutMetric, LayoutNode, SolvedPage, TextNode } from "../../types/layout";
import type { Rect } from "../../types/geometry";
import type { TypographyRole } from "../../types/tokens";
import { pageFrame } from "../shared/components";
import { box, group, rule } from "../shared/nodes";
import { minimumAreaFit, type FitContext, type LayoutContext, type LayoutDefinition } from "../shared/types";
import { probeContext } from "../shared/promptPages";

type Words = { title: string; meta: string; story: string; reflection: string; scriptures: string; design: string; photos: number; captions: string[] };

function wordsOf(module: FitContext["module"]): Words {
  const blocks = module?.promptSet?.blocks ?? [];
  const get = (id: string) => blocks.find((b) => b.id === id);
  const photos = Math.max(0, Math.min(12, Math.round(get("design")?.weight ?? 0)));
  return {
    title: get("title")?.label.trim() ?? "",
    meta: get("meta")?.label.trim() ?? "",
    story: get("story")?.label ?? "",
    reflection: get("reflection")?.label.trim() ?? "",
    scriptures: get("scriptures")?.label.trim() ?? "",
    design: get("design")?.label ?? "full-testimony",
    photos,
    captions: Array.from({ length: photos }, (_, i) => get(`cap-${i}`)?.label.trim() ?? ""),
  };
}

const GAP = 0.18;
/** A caption sits clear of its picture's frame (labels keep 0.1 in from a border). */
const CAPTION_H = 0.36;
/** The title keeps its gap above the date line. */
const TITLE_GAP = 0.15;
type Ctx = Pick<LayoutContext, "typography">;
const sizeOf = (c: Ctx, role: TypographyRole) => styleForRole(c.typography, role).sizePt;
const leadOf = (c: Ctx, role: TypographyRole) => c.typography.roles[role].lineHeight || 1.4;
const lineH = (c: Ctx, role: TypographyRole) => (sizeOf(c, role) * leadOf(c, role)) / 72;

/** Greedy word wrap of one paragraph at a role's size. */
function wrap(c: Ctx, role: TypographyRole, text: string, width: number): string[] {
  const m = getLayoutMeasurer().measure, st = styleForRole(c.typography, role);
  const out: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && m(next, st) > width) {
      out.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

type Line = { text: string; role: TypographyRole; gapBefore: number };
/** The story as paragraphs: a line in capitals (a reflection heading) is a heading paragraph. */
type Para = { words: string[]; role: TypographyRole };
function paragraphs(story: string): Para[] {
  return story.split("\n").map((p) => p.trim()).filter(Boolean).map((p) => ({ words: p.split(/\s+/), role: p.length < 60 && /[A-Z]/.test(p) && p === p.toUpperCase() ? "subheading" : "body" }));
}
/** Text regions on the first page and the photo slots, by design. `body` = the page body below the header. */
type Plan = { slots: Rect[]; regions: Rect[]; reflection?: Rect };
function planFirst(design: string, body: Rect, photos: number, words: Words, c: Ctx): Plan {
  const { x, y, w, h } = body;
  const n = Math.max(0, photos);
  const row = (top: number, height: number, count: number, left = x, width = w): Rect[] => {
    const cw = (width - GAP * (count - 1)) / count;
    return Array.from({ length: count }, (_, i) => ({ x: left + i * (cw + GAP), y: top, w: cw, h: height }));
  };
  const cap = words.captions.some(Boolean) ? CAPTION_H : 0;
  // A collage grid: each cell leaves room under its picture for a caption (when any picture has one).
  const grid = (top: number, height: number, count: number): Rect[] => {
    const cols = count <= 2 ? count : count <= 4 ? 2 : count <= 9 ? 3 : 4;
    const rows = Math.ceil(count / cols);
    const ch = (height - GAP * (rows - 1)) / rows;
    return Array.from({ length: count }, (_, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, count - r * cols), cw = (w - GAP * (cols - 1)) / cols;
      const left = x + (w - (inRow * cw + (inRow - 1) * GAP)) / 2;
      return { x: left + (i % cols) * (cw + GAP), y: top + r * (ch + GAP), w: cw, h: ch - cap };
    });
  };
  // A reflection box (God Spoke It) sized to its words, at the bottom of the first page.
  const reflH = words.reflection ? Math.min(h * 0.35, lineH(c, "body") * (wrap(c, "body", words.reflection, w - 0.5).length + 1.6) + 0.2) : 0;
  const reflection = words.reflection ? { x, y: y + h - reflH, w, h: reflH } : undefined;
  const hh = h - (reflection ? reflH + GAP : 0);
  switch (design) {
    case "photo-celebration": {
      const ph = n ? hh * 0.74 : 0;
      return { slots: n ? row(y, ph - cap, Math.min(n, 2)) : [], regions: [{ x, y: y + ph + GAP, w, h: hh - ph - GAP }], reflection };
    }
    case "year-of-done": case "victory-collage": {
      const ph = n ? hh * (design === "year-of-done" ? 0.6 : 0.68) : 0;
      return { slots: n ? grid(y, ph, n) : [], regions: [{ x, y: y + ph + GAP, w, h: hh - ph - GAP }], reflection };
    }
    case "provision-record": {
      const cw = n ? w * 0.4 : 0;
      const count = Math.min(Math.max(n, 0), 3);
      const each = count ? (hh - GAP * (count - 1)) / count : 0;
      const slots = Array.from({ length: count }, (_, i) => ({ x, y: y + i * (each + GAP), w: cw, h: each - cap }));
      return { slots, regions: [{ x: x + cw + (n ? GAP : 0), y, w: w - cw - (n ? GAP : 0), h: hh }], reflection };
    }
    case "long-form": case "god-spoke-it": {
      if (!n) return { slots: [], regions: [{ x, y, w, h: hh }], reflection };
      const pw = w * 0.42, ph = Math.min(hh * 0.48, pw * 1.3);
      return { slots: [{ x, y, w: pw, h: ph - cap }], regions: [{ x: x + pw + GAP, y, w: w - pw - GAP, h: ph }, { x, y: y + ph + GAP, w, h: hh - ph - GAP }], reflection };
    }
    case "it-is-finished": {
      const ph = n ? hh * 0.62 : 0, pw = n ? Math.min(w * 0.7, ph * 0.75) : 0;
      return { slots: n ? [{ x: x + (w - pw) / 2, y, w: pw, h: ph - cap }] : [], regions: [{ x, y: y + ph + GAP, w, h: hh - ph - GAP }], reflection };
    }
    default: {
      // Full Testimony: a band of up to three pictures above the story.
      const ph = n ? hh * 0.42 : 0;
      return { slots: n ? row(y, ph - cap, Math.min(n, 3)) : [], regions: [{ x, y: y + ph + GAP, w, h: hh - ph - GAP }], reflection };
    }
  }
}

/**
 * How the story spreads over regions: the first page's regions in order, then one full region per continuation
 * page. The position (paragraph, word) carries from region to region, so a paragraph cut by a region continues
 * in the next one at that region's width. Text is never shrunk.
 */
function flow(c: Ctx, all: string, firstRegions: Rect[], contRegion: Rect | null, maxPages = 40): { pages: { region: Rect; lines: Line[] }[][] } {
  const paras = paragraphs(all);
  const m = getLayoutMeasurer().measure;
  let pi = 0, wi = 0;
  const done = () => pi >= paras.length;
  const fill = (region: Rect): Line[] => {
    const lines: Line[] = [];
    let used = 0;
    while (!done()) {
      const p = paras[pi], st = styleForRole(c.typography, p.role), lh = lineH(c, p.role);
      const gap = wi === 0 && (lines.length || used) ? lineH(c, "body") * 0.45 : 0;
      if (used + gap + lh > region.h + 1e-6) break;
      let line = "";
      while (wi < p.words.length) {
        const next = line ? `${line} ${p.words[wi]}` : p.words[wi];
        if (line && m(next, st) > region.w) break;
        line = next;
        wi++;
      }
      lines.push({ text: line, role: p.role, gapBefore: gap });
      used += gap + lh;
      if (wi >= p.words.length) { pi++; wi = 0; }
    }
    return lines;
  };
  const pages: { region: Rect; lines: Line[] }[][] = [firstRegions.map((region) => ({ region, lines: fill(region) }))];
  while (!done() && contRegion && pages.length < maxPages) {
    const lines = fill(contRegion);
    pages.push([{ region: contRegion, lines }]);
    if (!lines.length) break;
  }
  return { pages };
}

/** The whole text that flows: the story, then the approved scripture references. */
const flowingText = (w: Words) => [w.story.trim(), w.scriptures ? `SCRIPTURES\n${w.scriptures}` : ""].filter(Boolean).join("\n\n");

/** Header height: the title (wrapped to two lines at most) + the date line + the rule. */
function headerH(c: Ctx, w: Words, width: number): number {
  const titleLines = w.title ? Math.min(2, wrap(c, "pageTitle", w.title, width).length) : 0;
  return titleLines * lineH(c, "pageTitle") + (w.meta ? lineH(c, "date") + TITLE_GAP : 0) + 0.24;
}

function geometry(ctx: Pick<LayoutContext, "typography" | "options" | "spacing"> & { pages: LayoutContext["pages"]; module?: FitContext["module"]; wording?: LayoutContext["wording"] }, words: Words) {
  const frame = pageFrame(ctx as LayoutContext, 0, { headerH: 0, headerRule: false });
  const body = frame.body;
  const hh = headerH(ctx, words, body.w);
  const plan = planFirst(words.design, { x: body.x, y: body.y + hh, w: body.w, h: body.h - hh }, words.photos, words, ctx);
  const contHead = lineH(ctx, "date") + 0.2;
  const cont = { x: body.x, y: body.y + contHead, w: body.w, h: body.h - contHead };
  return { frame, body, hh, plan, cont };
}

export function memorialPages(ctx: FitContext): number {
  const words = wordsOf(ctx.module);
  const lctx = probeContext(ctx, 1);
  const { plan, cont } = geometry(lctx, words);
  return Math.max(1, flow(ctx, flowingText(words), plan.regions, cont).pages.length);
}

function textNode(id: string, rect: Rect, lines: string[], role: TypographyRole, sizePt: number, lineHeight: number, align: TextNode["align"] = "left"): TextNode {
  return { type: "text", id, component: "Text", rect, functional: true, text: lines.join(" "), role, align, vAlign: "top", wrap: false, fit: { sizePt, lineHeight, lines } };
}

export function solveMemorial(ctx: LayoutContext): SolvedPage[] {
  const words = wordsOf(ctx.module);
  const { plan } = geometry(ctx, words);
  const out: SolvedPage[] = [];
  const contFrame = (i: number) => pageFrame(ctx, i, { headerH: 0, headerRule: false });
  const c0 = contFrame(Math.min(1, ctx.pages.length - 1));
  const contHead = lineH(ctx, "date") + 0.2;
  const cont = ctx.pages.length > 1 ? { x: c0.body.x, y: c0.body.y + contHead, w: c0.body.w, h: c0.body.h - contHead } : null;
  const flowed = flow(ctx, flowingText(words), plan.regions, cont, ctx.pages.length).pages;
  const titleSt = styleForRole(ctx.typography, "pageTitle"), bodySt = styleForRole(ctx.typography, "body");

  ctx.pages.forEach((_, pi) => {
    const frame = contFrame(pi);
    const body = frame.body;
    const nodes: LayoutNode[] = [...frame.nodes];
    const diagnostics = [...frame.diagnostics];
    if (pi === 0) {
      // Header: title, date + categories, accent rule.
      let y = body.y;
      if (words.title) {
        const tl = wrap(ctx, "pageTitle", words.title, body.w).slice(0, 2);
        const h = tl.length * lineH(ctx, "pageTitle");
        nodes.push({ ...textNode("mem-title", { x: body.x, y, w: body.w, h }, tl, "pageTitle", titleSt.sizePt, leadOf(ctx, "pageTitle"), "center"), component: "PageHeader", semantic: "pageTitle" });
        y += h + (words.meta ? TITLE_GAP : 0);
      }
      if (words.meta) {
        const h = lineH(ctx, "date");
        nodes.push(textNode("mem-meta", { x: body.x, y, w: body.w, h }, [words.meta], "date", sizeOf(ctx, "date"), leadOf(ctx, "date"), "center"));
        y += h;
      }
      nodes.push({ ...rule("mem-rule", body.x + body.w * 0.3, y + 0.1, body.x + body.w * 0.7, y + 0.1, { color: "accent", strokePt: 1 }), functional: false });
      // Pictures: a slot each (the artwork engine places the picture there), a thin frame, the caption under it.
      plan.slots.forEach((r, i) => {
        nodes.push(group(`mem-photo-${i}`, "Section", r));
        nodes.push({ ...box(`mem-frame-${i}`, r, { stroke: "border", strokePt: 0.75 }), functional: false });
        const cap = words.captions[i];
        if (cap) nodes.push(textNode(`mem-cap-${i}`, { x: r.x, y: r.y + r.h + 0.12, w: r.w, h: CAPTION_H - 0.12 }, [cap], "label", sizeOf(ctx, "label"), 1.2, "center"));
      });
      if (plan.reflection) {
        const r = plan.reflection;
        nodes.push({ ...box("mem-reflection-box", r, { stroke: "accent", strokePt: 1, fill: "accent", fillOpacity: 0.08, radiusIn: 0.08 }), functional: false });
        const lines = wrap(ctx, "body", words.reflection, r.w - 0.5);
        nodes.push(textNode("mem-reflection", { x: r.x + 0.25, y: r.y + 0.15, w: r.w - 0.5, h: r.h - 0.3 }, lines, "body", bodySt.sizePt, leadOf(ctx, "body")));
      }
    } else {
      // Continuation page: "<title> (continued)".
      const h = lineH(ctx, "date");
      nodes.push(textNode("mem-cont", { x: body.x, y: body.y, w: body.w, h }, [`${words.title || "Memorial"} (continued)`], "date", sizeOf(ctx, "date"), 1.3, "center"));
    }
    // The story: one text node per region, at the body size (never shrunk).
    (flowed[pi] ?? []).forEach(({ region, lines }, k) => {
      let y = region.y;
      lines.forEach((l, j) => {
        y += l.gapBefore;
        const st = styleForRole(ctx.typography, l.role), lh = lineH(ctx, l.role);
        nodes.push(textNode(`mem-story-${k}-${j}`, { x: region.x, y, w: region.w, h: lh }, [l.text], l.role, st.sizePt, leadOf(ctx, l.role)));
        y += lh;
      });
    });
    if (pi === ctx.pages.length - 1 && flowed.length > ctx.pages.length) diagnostics.push({ severity: "warning", rule: "min-writing-area", componentId: "mem-story", message: "The story is longer than its pages: some of it is not shown." });
    const metrics: LayoutMetric[] = [{ label: "Story lines on this page", value: (flowed[pi] ?? []).reduce((n, r) => n + r.lines.length, 0), unit: "count", provenance: { geometryClass: "user-design", basis: "body size, never shrunk" } }];
    out.push({ nodes, diagnostics, metrics, regions: { mainContent: body } });
  });
  return out;
}

export const memorialPage: LayoutDefinition = {
  id: "memorial-page",
  label: "Memorial page (REMEMBER)",
  family: "journal",
  description: "A memorial entry: title, date, pictures in their slots, the story (continued on more pages when long), reflection and scriptures.",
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
