/**
 * A memorial book → an ordinary Product Studio project. Each book item becomes a step: memorials use the
 * "memorial-page" layout (long stories flow onto designed continuation pages), the book's own pages (covers,
 * dedication, contents, dividers, chapters, scrapbook, blank) the "memorial-book-page" layout. Pictures are placed in
 * their layout slots; the book's design style sets fonts, colors and page treatments; its typography controls set
 * the type sizes and spacing.
 *
 * Content, template and overrides stay apart: the WORDS come from the entry, the TEMPLATE from the entry's layout and
 * variation in the book's style, the OVERRIDES from the entry's saved design (moved / added elements). Editor changes
 * made to the project afterwards are kept by rebuild.ts.
 * Only the entries in the book are used: nothing else from the device goes into the project.
 */
import { createProject } from "../../presets/products/projectFactory";
import { PRINT_PROFILES } from "../../presets/printProfiles/printProfiles";
import type { ProductProject } from "../../types/project";
import type { ArtworkAsset, ArtworkPlacement } from "../../types/artwork";
import type { BookStep } from "../../types/recipe";
import type { PromptBlock } from "../../types/prompts";
import {
  approvedScriptures, BOOK_PRESETS, bookItems, entryTitle, eventDate, layoutInfo, PROPHETIC_KINDS, FULFILLMENT, recipientShown, storyText, updatesText,
  type BookItem, type DesignStyleId, type EntryDesign, type MemorialBook, type MemorialEntry, type MemorialMedia,
} from "./model";
import { designStyle, STYLE_FOR_PRESET, variantOf } from "./styles";
import type { MemorialLook } from "../../layouts/book/memorialPage";

/** The step a book item becomes (memorials keep the ids they always had: mem-<entry id>). */
export const stepIdOfItem = (i: BookItem) =>
  i.kind === "entry" ? (i.id === `entry-${i.entryId}` ? `mem-${i.entryId}` : `mem-${i.id}`) : i.kind === "title" && i.id === "title" ? "book-title" : `mem-${i.id}`;
export const stepIdOf = (e: MemorialEntry) => `mem-${e.id}`;

/** The pictures this entry prints: up to its layout's most. */
export const printedMedia = (e: MemorialEntry) => e.media.slice(0, layoutInfo(e.layout).photos[1]);

export const bookStyleId = (b: Pick<MemorialBook, "style" | "preset">): DesignStyleId => b.style ?? STYLE_FOR_PRESET[b.preset] ?? "burgundy-gold";

const label = (id: string, text: string, extra: Partial<PromptBlock> = {}): PromptBlock => ({ id, label: text, space: "fixed", responseStyle: "blank", ...extra }) as PromptBlock;
const aspect = (m: MemorialMedia) => { const r = m.rotation === 90 || m.rotation === 270; return Math.round(((r ? m.h : m.w) / Math.max(1, r ? m.w : m.h)) * 100) / 100; };

type BookLook = Pick<MemorialBook, "style" | "preset" | "type" | "custom">;

/** The page's look: style, variation, elements switched on, book typography, saved overrides. */
export function lookOf(e: MemorialEntry, book: BookLook, over?: EntryDesign): MemorialLook {
  const d = { ...(e.design ?? {}), ...(over ?? {}) };
  const media = printedMedia(e);
  return {
    style: d.style ?? bookStyleId(book), variant: variantOf(e.layout, d.variant, media.length),
    ...(d.frame ? { frame: d.frame } : {}), ...(d.tape !== undefined ? { tape: d.tape } : {}), ...(d.botanical !== undefined ? { botanical: d.botanical } : {}),
    ...(d.texture !== undefined ? { texture: d.texture } : {}), ...(d.dropCap !== undefined ? { dropCap: d.dropCap } : {}), ...(d.handwrittenCaptions !== undefined ? { handwritten: d.handwrittenCaptions } : {}),
    ...(book.type ? { type: book.type } : {}), aspects: media.map(aspect),
    ...(d.continuation ? { continuation: d.continuation } : {}),
    ...(d.overrides?.length ? { overrides: d.overrides } : {}), ...(d.elements?.length ? { elements: d.elements } : {}),
    ...(book.style === "custom" && book.custom ? { fonts: { heading: book.custom.heading, body: book.custom.body, script: book.custom.script } } : {}),
  };
}

/** The eyebrow over the title: the prophetic milestone's name, or the layout's keepsake line. */
function eyebrowOf(e: MemorialEntry): string {
  if (e.prophetic && !e.prophetic.privateOnly) return PROPHETIC_KINDS.find((k) => k.id === e.prophetic!.kind)?.label ?? "";
  if (e.layout === "it-is-finished") return "It Is Finished";
  if (e.layout === "year-of-done") return "Year of Done";
  if (e.layout === "provision-record") return "A Record of Provision";
  if (e.layout === "god-spoke-it") return "God Spoke It";
  return "";
}

/** A prophetic milestone's parts, each kept apart: the word, my interpretation, the report, my reflection. */
export function propheticText(e: MemorialEntry): { word: string; wordMeta: string; story: string } {
  const p = e.prophetic;
  // Kept private: saved, never printed or exported.
  if (!p || p.privateOnly) return { word: "", wordMeta: "", story: "" };
  const f = (id: string) => (p.fields[id] ?? "").trim();
  const who = recipientShown(p);
  const meta = [f("dateReceived") && `Received ${f("dateReceived")}`, f("dateSpoken") && `Spoken ${f("dateSpoken")}`, who && `For ${who}`].filter(Boolean).join(" · ");
  const status = FULFILLMENT.find((x) => x.id === p.fulfillment)?.label ?? "";
  const section = (head: string, ...ids: string[]) => { const t = ids.map(f).filter(Boolean).join("\n\n"); return t ? `${head}\n${t}` : ""; };
  const story = [
    section("WHAT SURROUNDED IT", "circumstances", "sensedBefore", "experiencedWhile", "howItCame"),
    section("WHAT I UNDERSTOOD THEN", "interpretation", "respondedAfter"),
    [section(`WHAT WAS REPORTED${f("dateFulfilled") ? ` · ${f("dateFulfilled").toUpperCase()}` : ""}`, "whatOccurred", "supporting", "ministryEffect"), status ? `Fulfillment, as I understand it: ${status}.` : ""].filter(Boolean).join("\n"),
    section("WHAT I LEARNED", "feltLearning", "learnedGod", "learnedSpirit", "faithEffect"),
  ].filter(Boolean).join("\n\n");
  return { word: f("originalWord"), wordMeta: meta, story };
}

export function memorialBlocks(e: MemorialEntry, look: MemorialLook): PromptBlock[] {
  const meta = [e.showDate ? eventDate(e) : "", e.showCategories ? e.categories.join(" · ") : ""].filter(Boolean).join("  ·  ");
  const media = printedMedia(e);
  const scriptures = approvedScriptures(e).map((s) => s.ref.trim()).join("; ");
  const d = e.design ?? {};
  const pro = propheticText(e);
  const story = [storyText(e), pro.story, updatesText(e)].filter((x) => x.trim()).join("\n\n");
  return [
    label("title", entryTitle(e)),
    label("meta", meta),
    label("eyebrow", eyebrowOf(e)),
    label("story", story),
    label("reflection", (e.reflection ?? "").trim()),
    label("scriptures", scriptures),
    label("word", pro.word),
    label("word-meta", pro.wordMeta),
    label("quote", (d.pullQuote ?? "").trim()),
    label("callout", d.callout?.ref.trim() ? `${d.callout.ref.trim()}\n${d.callout.text.trim()}` : ""),
    label("milestone", (d.milestone ?? "").trim()),
    label("statement", (d.statement ?? "").trim()),
    label("design", e.layout, { weight: media.length }),
    label("look", JSON.stringify(look)),
    ...media.map((m, i) => label(`cap-${i}`, m.caption)),
  ];
}

export function memorialStep(e: MemorialEntry, book: BookLook, item?: BookItem): BookStep {
  const look = lookOf(e, book, item?.style ? { style: item.style } : undefined);
  return {
    kind: "step", id: item ? stepIdOfItem(item) : stepIdOf(e), module: "custom", layoutId: "memorial-page", cadence: { type: "copies", count: 1 },
    title: entryTitle(e), promptSet: { blocks: memorialBlocks(e, look) },
  } as BookStep;
}

const PAGE_NAMES: Record<string, string> = { cover: "Front cover", "back-cover": "Back cover", title: "Title page", dedication: "Dedication", contents: "Contents", divider: "Section divider", chapter: "Chapter opening", blank: "Blank page", scrapbook: "Scrapbook page" };

function bookPageStep(item: BookItem, book: MemorialBook, toc: string): BookStep {
  const look: MemorialLook = { style: item.style ?? bookStyleId(book), ...(book.type ? { type: book.type } : {}), ...(book.style === "custom" && book.custom ? { fonts: book.custom } : {}) };
  const media = item.media ?? [];
  const title = item.title ?? (item.kind === "title" || item.kind === "cover" ? book.title : "");
  const subtitle = item.subtitle ?? (item.kind === "title" || item.kind === "cover" ? book.subtitle : "");
  return {
    kind: "step", id: stepIdOfItem(item), module: "custom", layoutId: "memorial-book-page", cadence: { type: "copies", count: 1 },
    title: title || PAGE_NAMES[item.kind] || "Page",
    promptSet: {
      blocks: [
        label("kind", item.kind), label("title", title || ""), label("subtitle", subtitle || ""), label("text", item.text ?? ""),
        label("toc", item.kind === "contents" ? toc : ""), label("design", item.kind, { weight: media.length }), label("look", JSON.stringify(look)),
        ...media.map((m, i) => label(`cap-${i}`, m.caption)),
      ],
    },
  } as BookStep;
}

function placementsFor(stepId: string, media: MemorialMedia[], assets: Map<string, ArtworkAsset>, out: ArtworkPlacement[]) {
  media.forEach((m, i) => {
    const assetId = m.rotatedAssetId ?? m.assetId;
    const rotated = m.rotation === 90 || m.rotation === 270;
    if (!assets.has(assetId)) assets.set(assetId, { id: assetId, name: m.name, mime: m.mime, widthPx: rotated ? m.h : m.w, heightPx: rotated ? m.w : m.h, hasAlpha: false, bytes: 0, addedAt: "" });
    // Every page of the item: the picture shows wherever its slot is (the first page, or a continuation page).
    out.push({ id: `${stepId}-photo-${i}`, use: "background", assetId, targets: [{ item: stepId }], fit: m.fit, crop: m.crop, opacity: 1, extent: "region", slot: `mem-photo-${i}` });
  });
}

/** Typography from the style and the book's controls (all still changeable in the editor, Typography). */
function typographyOf(book: MemorialBook) {
  const S = designStyle(bookStyleId(book));
  const t = book.type ?? {};
  const c = book.style === "custom" ? book.custom ?? {} : {};
  const heading = c.heading ?? S.fonts.heading, body = c.body ?? S.fonts.body, script = c.script ?? S.fonts.script;
  return {
    fonts: { cover: heading, headings: heading, subheadings: body, body, accent: script },
    roleOverrides: {
      pageTitle: { sizePt: t.titlePt ?? S.sizes.title, trackingEm: t.titleTracking ?? S.titleTracking, lineHeight: 1.12 },
      coverSubtitle: { sizePt: t.subtitlePt ?? Math.round(S.sizes.body * 1.25) },
      body: { sizePt: t.bodyPt ?? S.sizes.body, lineHeight: t.lineSpacing ?? S.sizes.lead },
      subheading: { sizePt: Math.max(8, Math.round((t.bodyPt ?? S.sizes.body) * 0.82 * 2) / 2), lineHeight: 1.8 },
      date: { sizePt: t.datePt ?? S.sizes.date, weight: 400 },
      label: { sizePt: S.sizes.label },
    },
  };
}

export function paletteOf(book: MemorialBook): string {
  const S = designStyle(bookStyleId(book));
  if (book.style === "custom" && book.custom?.paletteId) return book.custom.paletteId;
  return book.style ? S.paletteId : (BOOK_PRESETS.find((p) => p.id === book.preset) ?? BOOK_PRESETS[0]).paletteId;
}

/**
 * The project REMEMBER generates for a book (before editor changes are merged in, rebuild.ts). `toc`: the contents
 * page's lines (title TAB page TAB level), worked out from a first pass (rebuild.ts withContents).
 */
export function assembleBook(book: MemorialBook, entries: MemorialEntry[], id?: string, toc = ""): ProductProject {
  const byId = new Map(entries.map((e) => [e.id, e] as const));
  const items = bookItems(book).filter((i) => i.kind !== "entry" || byId.has(i.entryId!));
  const S = designStyle(bookStyleId(book));
  const structure = items.map((it) => (it.kind === "entry" ? memorialStep(byId.get(it.entryId!)!, book, it) : bookPageStep(it, book, toc)));
  const project = createProject("custom", {
    name: book.title || "Book of Remembrance",
    dimensions: { sizePresetId: book.sizeId, orientation: "portrait" },
    production: { bindingType: book.binding, printProfileId: (PRINT_PROFILES.find((p) => p.bindingRules.supported.includes(book.binding)) ?? PRINT_PROFILES[0]).id, duplex: book.binding !== "digital", includeBleed: false },
    colors: { paletteId: paletteOf(book), ...(book.style && book.style !== "custom" && S.colors ? { overrides: S.colors } : {}), ...(book.style && S.paper ? { paper: S.paper } : {}) },
    typography: typographyOf(book),
    layoutOptions: { showPageNumbers: true, spreadMode: "continuous" },
    recipe: { items: [], ordering: "sequential", structure },
  } as never) as ProductProject;
  const assets = new Map<string, ArtworkAsset>();
  const placements: ArtworkPlacement[] = [];
  for (const it of items) placementsFor(stepIdOfItem(it), it.kind === "entry" ? printedMedia(byId.get(it.entryId!)!) : it.media ?? [], assets, placements);
  const out = placements.length ? { ...project, artwork: { assets: [...assets.values()], placements } } : project;
  return id ? { ...out, id } : out;
}

/** One memorial as a page of its own (the wizard's editor and single-page export): a stable id, so editor changes keep. */
export const singleBookOf = (e: MemorialEntry, from?: Partial<MemorialBook>): MemorialBook => ({
  id: `single-${e.id}`, title: entryTitle(e), subtitle: "", createdAt: e.createdAt, updatedAt: e.updatedAt, entries: [e.id], sizeId: "8.5x11", binding: "digital",
  preset: "burgundy-gold", titlePage: false, ...(from ?? {}), items: [{ id: `entry-${e.id}`, kind: "entry", entryId: e.id }],
});
