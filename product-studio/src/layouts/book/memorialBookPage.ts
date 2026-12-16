/**
 * MEMORIAL BOOK PAGES (REMEMBER, refinement brief §11) — the pages around the memorials, in the book's design style:
 * front cover, title page, dedication, table of contents, section dividers, chapter openings, freeform scrapbook
 * pages, blank pages and the back cover.
 *
 * Blocks: "kind", "title", "subtitle", "text", "toc" (one line per memorial: title TAB page TAB level), "look" (the
 * same design JSON as memorial pages: style, overrides, added elements), "design" (weight = pictures), "cap-<n>".
 * Pictures go in slots `mem-photo-<n>` exactly as on memorial pages.
 */
import type { LayoutNode, SolvedPage } from "../../types/layout";
import type { Rect } from "../../types/geometry";
import { pageFrame } from "../shared/components";
import { rule } from "../shared/nodes";
import { minimumAreaFit, type LayoutContext, type LayoutDefinition } from "../shared/types";
import { deco, designOf, drawPhoto, fillBox, fitInk, GAP, grid, inkH, ornamentRule, parseLook, scatter, sizeOf, textNode, texture, wrapInk, type Ink, type Z } from "./memorialPage";
import type { PageElement } from "../../engines/remember/model";

function blocksOf(ctx: LayoutContext) {
  const blocks = ctx.module?.promptSet?.blocks ?? [];
  const t = (id: string) => blocks.find((b) => b.id === id)?.label ?? "";
  const photos = Math.max(0, Math.min(8, Math.round(blocks.find((b) => b.id === "design")?.weight ?? 0)));
  return { kind: t("kind"), title: t("title").trim(), subtitle: t("subtitle").trim(), text: t("text").trim(), toc: t("toc"), look: parseLook(t("look")), photos, captions: Array.from({ length: photos }, (_, i) => t(`cap-${i}`).trim()) };
}

export function solveBookPage(ctx: LayoutContext): SolvedPage[] {
  const b = blocksOf(ctx);
  const d = designOf(ctx, b.look);
  const S = d.S;
  const frame = pageFrame(ctx, 0, { headerH: 0, headerRule: false });
  const body = frame.body;
  const g = ctx.pages[0];
  const page: Rect = { x: 0, y: 0, w: g.trimWidthIn, h: g.trimHeightIn };
  const z: Z[] = [];
  const add = (n: LayoutNode, k = 0) => z.push({ n, z: k });
  const avoid: Rect[] = [];
  const cx = body.x, cw = body.w;
  const titleInk = (scale: number): Ink => ({ ...d.title(ctx, scale), lead: 1.1 });
  const subInk: Ink = { role: "coverSubtitle", size: Math.max(11, sizeOf(ctx, "coverSubtitle")), lead: 1.35, italic: S.header !== "yearbook" && S.header !== "minimal", tracking: 0.02 };
  const eyebrow: Ink = { role: "sectionHeading", size: Math.max(8, sizeOf(ctx, "label")), lead: 1.4, caps: true, tracking: 0.24 };
  const centerBlock = (lines: { text: string; ink: Ink; color?: "primary" | "text" | "mutedText" | "accent" | "background"; id: string }[], top: number, width = cw, left = cx) => {
    let y = top;
    for (const l of lines) {
      if (!l.text) continue;
      const wrapped = wrapInk(ctx, l.ink, l.text, width);
      add(textNode(l.id, { x: left, y, w: width, h: wrapped.length * inkH(l.ink) }, wrapped, l.ink, "center", l.color ?? "text"));
      y += wrapped.length * inkH(l.ink) + 0.14;
    }
    return y;
  };
  const heightOf = (lines: { text: string; ink: Ink }[], width = cw) => lines.reduce((s, l) => s + (l.text ? wrapInk(ctx, l.ink, l.text, width).length * inkH(l.ink) + 0.14 : 0), 0);

  switch (b.kind) {
    case "cover": {
      const full = { x: 0, y: 0, w: page.w, h: page.h };
      if (b.photos) {
        drawPhoto(ctx, { ...d, frame: "none", tape: false }, 0, full, "", z, { tape: false });
        avoid.push(full);
        const lines = [{ text: b.title, ink: titleInk(1.5), color: "primary" as const, id: "bk-title" }, { text: b.subtitle, ink: subInk, color: "text" as const, id: "bk-subtitle" }];
        const h = heightOf(lines, cw - 0.6) + 0.5;
        const band = { x: cx, y: body.y + body.h - h - 0.3, w: cw, h };
        add(fillBox("bk-band", band, { fillHex: "#FFFFFF", fillOpacity: 0.9 }), 5);
        z.push(...[] as Z[]);
        const y0 = band.y + 0.25;
        let y = y0;
        for (const l of lines) {
          if (!l.text) continue;
          const wrapped = wrapInk(ctx, l.ink, l.text, cw - 0.6);
          add(textNode(l.id, { x: cx + 0.3, y, w: cw - 0.6, h: wrapped.length * inkH(l.ink) }, wrapped, l.ink, "center", l.color), 6);
          y += wrapped.length * inkH(l.ink) + 0.14;
        }
      } else {
        // A typographic cover: a deep color field with the title in paper color, framed by a gold rule.
        const field = { x: 0, y: 0, w: page.w, h: page.h };
        const dark = S.id !== "clean-print" && S.id !== "minimalist-photo";
        if (dark) add(fillBox("bk-field", field, { fill: "primary", fillOpacity: 1 }), -2);
        add(deco({ ...rule("bk-frame-t", body.x, body.y, body.x + body.w, body.y, { color: "accent", strokePt: 0.8 }) }), -1);
        add(deco({ ...rule("bk-frame-b", body.x, body.y + body.h, body.x + body.w, body.y + body.h, { color: "accent", strokePt: 0.8 }) }), -1);
        const lines = [
          { text: "A Book of Remembrance", ink: eyebrow, color: "accent" as const, id: "bk-eyebrow" },
          { text: b.title, ink: titleInk(1.7), color: (dark ? "background" : "primary") as "background" | "primary", id: "bk-title" },
          { text: b.subtitle, ink: subInk, color: (dark ? "background" : "text") as "background" | "text", id: "bk-subtitle" },
        ];
        const h = heightOf(lines);
        const y = centerBlock(lines, body.y + (body.h - h) / 2 - 0.3);
        ornamentRule({ ...d, botanical: d.botanical }, "bk-orn", cx, y + 0.2, cw, true).forEach((n) => add(n));
      }
      break;
    }
    case "back-cover": {
      const lines = [{ text: b.text || "“Remember the wonders He has done.” — Psalm 105:5", ink: { ...subInk, size: subInk.size * 1.05 }, color: "text" as const, id: "bk-text" }];
      const h = heightOf(lines, cw * 0.7);
      ornamentRule(d, "bk-orn", cx, body.y + (body.h - h) / 2 - 0.35, cw, true).forEach((n) => add(n));
      centerBlock(lines, body.y + (body.h - h) / 2, cw * 0.7, cx + cw * 0.15);
      if (b.title) centerBlock([{ text: b.title.toUpperCase(), ink: eyebrow, color: "mutedText", id: "bk-title" }], body.y + body.h - 0.5);
      break;
    }
    case "dedication": {
      const lines = [{ text: "Dedication", ink: eyebrow, color: "accent" as const, id: "bk-eyebrow" }, { text: b.text || b.title, ink: { ...subInk, size: subInk.size * 1.15, italic: true }, color: "text" as const, id: "bk-text" }];
      const h = heightOf(lines, cw * 0.7);
      const y = centerBlock(lines, body.y + body.h * 0.36 - h / 2, cw * 0.7, cx + cw * 0.15);
      ornamentRule(d, "bk-orn", cx, y + 0.2, cw, true).forEach((n) => add(n));
      break;
    }
    case "contents": {
      let y = centerBlock([{ text: b.title || "Contents", ink: titleInk(1), color: "primary", id: "bk-title" }], body.y + 0.2);
      ornamentRule(d, "bk-orn", cx, y + 0.05, cw, true).forEach((n) => add(n));
      y += 0.45;
      const rowInk: Ink = { role: "body", size: sizeOf(ctx, "body"), lead: 1.5 };
      const secInk: Ink = { role: "sectionHeading", size: Math.max(8, sizeOf(ctx, "label")), lead: 1.6, caps: true, tracking: 0.16 };
      const rows = b.toc.split("\n").filter(Boolean).map((l) => { const [t, p, lvl] = l.split("\t"); return { t, p, section: lvl === "1" }; });
      rows.forEach((r, i) => {
        const ink = r.section ? secInk : rowInk;
        if (y + inkH(ink) > body.y + body.h) return;
        if (r.section && i > 0) y += 0.12;
        const pw = 0.5;
        // A long entry name shrinks to stay on its one line rather than losing words.
        const { ink: rInk, lines } = fitInk(ctx, ink, r.t, cw - pw - 0.4, 1, Math.min(ink.size, 6.5));
        add(textNode(`bk-toc-${i}`, { x: cx + (r.section ? 0 : 0.2), y, w: cw - pw - 0.4, h: inkH(ink) }, lines, rInk, "left", r.section ? "primary" : "text"));
        add(textNode(`bk-toc-p-${i}`, { x: cx + cw - pw, y, w: pw, h: inkH(ink) }, [r.p ?? ""], ink, "right", "mutedText"));
        if (!r.section) add({ ...deco(rule(`bk-toc-l-${i}`, cx + 0.2, y + inkH(ink) - 0.03, cx + cw, y + inkH(ink) - 0.03, { color: "line", strokePt: 0.3 })), dashIn: [0.01, 0.05] as [number, number] });
        y += inkH(ink);
      });
      break;
    }
    case "divider":
    case "chapter": {
      const photo = b.photos > 0;
      const dark = b.kind === "divider" && !photo && S.id !== "clean-print" && S.id !== "minimalist-photo";
      if (dark) add(fillBox("bk-field", { x: 0, y: 0, w: page.w, h: page.h }, { fill: "primary", fillOpacity: 1 }), -2);
      let top = body.y + body.h * (photo ? 0.06 : 0.32);
      if (photo) {
        const ph = body.h * 0.5;
        const cell = { x: cx + cw * 0.08, y: top, w: cw * 0.84, h: ph };
        drawPhoto(ctx, d, 0, cell, b.captions[0], z);
        avoid.push(cell);
        top += ph + GAP * 2;
      }
      const lines = [
        { text: b.kind === "chapter" ? "Chapter" : b.subtitle ? "" : "", ink: eyebrow, color: "accent" as const, id: "bk-eyebrow" },
        { text: b.title, ink: titleInk(b.kind === "divider" ? 1.6 : 1.3), color: (dark ? "background" : "primary") as "background" | "primary", id: "bk-title" },
        { text: b.subtitle, ink: subInk, color: (dark ? "background" : "text") as "background" | "text", id: "bk-subtitle" },
      ];
      let y = centerBlock(lines, top);
      ornamentRule(d, "bk-orn", cx, y + 0.1, cw, true).forEach((n) => add(n));
      y += 0.4;
      if (b.text) centerBlock([{ text: b.text, ink: { role: "body", size: sizeOf(ctx, "body") * 1.1, lead: 1.5, italic: true }, color: dark ? "background" : "text", id: "bk-text" }], y, cw * 0.72, cx + cw * 0.14);
      break;
    }
    case "scrapbook": {
      let y = body.y;
      if (b.title) y = centerBlock([{ text: b.title, ink: { ...titleInk(0.9), family: d.fonts.script, role: "accent", caps: false, italic: false, size: sizeOf(ctx, "pageTitle") * 1.4 }, color: "primary", id: "bk-title" }], y) + 0.1;
      const textH = b.text ? Math.min(body.h * 0.25, wrapInk(ctx, { role: "body", size: sizeOf(ctx, "body"), lead: 1.5 }, b.text, cw * 0.8).length * inkH({ role: "body", size: sizeOf(ctx, "body"), lead: 1.5 }) + 0.2) : 0;
      const area = { x: cx, y, w: cw, h: body.y + body.h - y - textH - (textH ? GAP : 0) };
      const cells = b.photos ? (S.id === "modern-scrapbook" || d.tape ? scatter(area.x, area.y, area.w, area.h, b.photos) : grid(area.x, area.y, area.w, area.h, b.photos)) : [];
      const sd = { ...d, frame: d.frame === "none" || d.frame === "thin" ? ("polaroid" as const) : d.frame };
      cells.forEach((r, i) => { drawPhoto(ctx, sd, i, r, b.captions[i], z, { tape: d.tape || i % 2 === 0 }); avoid.push(r); });
      if (b.text) {
        const ink: Ink = d.handwritten ? { ...d.caption, size: d.caption.size * 1.1 } : { role: "body", size: sizeOf(ctx, "body"), lead: 1.5, italic: true };
        const lines = wrapInk(ctx, ink, b.text, cw * 0.8);
        add(textNode("bk-text", { x: cx + cw * 0.1, y: body.y + body.h - textH, w: cw * 0.8, h: lines.length * inkH(ink) }, lines, ink, "center", "text"));
      }
      break;
    }
    case "title":
    default: {
      if (b.kind === "blank") break;
      const lines = [
        { text: b.title || "Book of Remembrance", ink: titleInk(1.4), color: "primary" as const, id: "bk-title" },
        { text: b.subtitle, ink: subInk, color: "text" as const, id: "bk-subtitle" },
      ];
      const h = heightOf(lines);
      const y = centerBlock(lines, body.y + body.h * 0.4 - h / 2);
      ornamentRule(d, "bk-orn", cx, y + 0.15, cw, true).forEach((n) => add(n));
      if (b.text) centerBlock([{ text: b.text, ink: { role: "body", size: sizeOf(ctx, "body"), lead: 1.5, italic: true }, color: "mutedText", id: "bk-text" }], y + 0.6, cw * 0.7, cx + cw * 0.15);
    }
  }
  // Added text boxes and decorations, then everything in layer order over the paper texture.
  const els: PageElement[] = b.look.elements ?? [];
  for (const e of els) {
    const r = { x: e.x, y: e.y, w: e.w, h: e.h };
    if (e.kind === "sprig") add({ ...textNode(`bk-el-${e.id}`, r, [""], { role: "accent", size: 10, lead: 1 }), glyph: "sprig", color: "accent", functional: false }, e.z ?? 1);
    else if (e.kind === "tape") add(fillBox(`bk-el-${e.id}`, r, { fill: "decorHighlight", fillOpacity: 0.75 }), e.z ?? 1);
    else if (e.kind === "rule") add(deco(rule(`bk-el-${e.id}`, r.x, r.y + r.h / 2, r.x + r.w, r.y + r.h / 2, { color: "accent", strokePt: 0.8 })), e.z ?? 1);
    else if (e.kind === "text" || e.kind === "quote") {
      const ink: Ink = e.font === "script" ? { role: "accent", size: e.sizePt ?? 18, lead: 1.2, family: d.fonts.script } : { role: "body", size: e.sizePt ?? sizeOf(ctx, "body"), lead: 1.45, italic: e.kind === "quote" };
      const lines = wrapInk(ctx, ink, e.text ?? "", r.w);
      add(textNode(`bk-el-${e.id}`, r, lines, ink, e.align ?? "left", (e.color ?? "text") as "text"), e.z ?? 1);
    }
  }
  const nodes: LayoutNode[] = [...frame.nodes, ...(b.kind === "cover" || b.kind === "divider" ? [] : texture(d, body, avoid)), ...z.map((x, k) => ({ ...x, k })).sort((a, c) => a.z - c.z || a.k - c.k).map((x) => x.n)];
  return [{ nodes, diagnostics: frame.diagnostics, metrics: [], regions: { mainContent: body } }];
}

export const memorialBookPage: LayoutDefinition = {
  id: "memorial-book-page",
  label: "Memorial book page (REMEMBER)",
  family: "journal",
  description: "A cover, title page, dedication, contents, divider, chapter opening, scrapbook, blank or back cover page in the book's design style.",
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
  fit: minimumAreaFit(3.5, 5, "Memorial book page"),
  solve: solveBookPage,
};
