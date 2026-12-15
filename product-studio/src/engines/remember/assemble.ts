/**
 * A memorial book → an ordinary Product Studio project: one "memorial-page" step per entry (the layout flows long
 * stories onto continuation pages), the pictures placed in their layout slots, the book's palette and fonts.
 * The editor customizes it and the existing export prints it (PDF, PNG, selected pages).
 * Only the entries in the book are used: nothing else from the device goes into the project.
 */
import { createProject } from "../../presets/products/projectFactory";
import { PRINT_PROFILES } from "../../presets/printProfiles/printProfiles";
import type { ProductProject } from "../../types/project";
import type { ArtworkAsset, ArtworkPlacement } from "../../types/artwork";
import type { BookStep } from "../../types/recipe";
import type { PromptBlock } from "../../types/prompts";
import { approvedScriptures, BOOK_PRESETS, entryTitle, eventDate, layoutInfo, storyText, type MemorialBook, type MemorialEntry } from "./model";

export const stepIdOf = (e: MemorialEntry) => `mem-${e.id}`;

/** The pictures this entry prints: up to its layout's most. */
export const printedMedia = (e: MemorialEntry) => e.media.slice(0, layoutInfo(e.layout).photos[1]);

export function memorialBlocks(e: MemorialEntry): PromptBlock[] {
  const meta = [e.showDate ? eventDate(e) : "", e.showCategories ? e.categories.join(" · ") : ""].filter(Boolean).join("  ·  ");
  const media = printedMedia(e);
  const scriptures = approvedScriptures(e).map((s) => s.ref.trim()).join("; ");
  const label = (id: string, text: string, extra: Partial<PromptBlock> = {}): PromptBlock => ({ id, label: text, space: "fixed", responseStyle: "blank", ...extra }) as PromptBlock;
  return [
    label("title", entryTitle(e)),
    label("meta", meta),
    label("story", storyText(e)),
    label("reflection", e.layout === "god-spoke-it" ? (e.reflection ?? "").trim() : ""),
    label("scriptures", scriptures),
    label("design", e.layout, { weight: media.length }),
    ...media.map((m, i) => label(`cap-${i}`, m.caption)),
  ];
}

export function memorialStep(e: MemorialEntry): BookStep {
  return { kind: "step", id: stepIdOf(e), module: "custom", layoutId: "memorial-page", cadence: { type: "copies", count: 1 }, title: entryTitle(e), promptSet: { blocks: memorialBlocks(e) } } as BookStep;
}

function titlePage(book: MemorialBook): BookStep {
  const blocks: PromptBlock[] = [
    { id: "sp1", label: "", space: "fill", responseStyle: "blank", weight: 2 },
    { id: "t", kind: "heading", label: book.title || "Book of Remembrance", textStyle: "title", headingAlign: "center", headingSizePt: 34 },
    ...(book.subtitle.trim() ? [{ id: "st", kind: "heading", label: book.subtitle.trim(), textStyle: "body", headingAlign: "center" } as PromptBlock] : []),
    { id: "sp2", label: "", space: "fill", responseStyle: "blank", weight: 3 },
  ] as PromptBlock[];
  return { kind: "step", id: "book-title", module: "custom", layoutId: "guided-page", cadence: { type: "copies", count: 1 }, title: "Title page", promptSet: { blocks } } as BookStep;
}

export function assembleBook(book: MemorialBook, entries: MemorialEntry[], id?: string): ProductProject {
  const byId = new Map(entries.map((e) => [e.id, e] as const));
  const inBook = book.entries.map((x) => byId.get(x)).filter((e): e is MemorialEntry => !!e);
  const preset = BOOK_PRESETS.find((p) => p.id === book.preset) ?? BOOK_PRESETS[0];
  const project = createProject("custom", {
    name: book.title || "Book of Remembrance",
    dimensions: { sizePresetId: book.sizeId, orientation: "portrait" },
    production: { bindingType: book.binding, printProfileId: (PRINT_PROFILES.find((p) => p.bindingRules.supported.includes(book.binding)) ?? PRINT_PROFILES[0]).id, duplex: book.binding !== "digital", includeBleed: false },
    colors: { paletteId: preset.paletteId },
    // Keepsake sizes: a large title and a comfortable story size (both changeable in the editor, Typography).
    typography: { fonts: { cover: preset.heading, headings: preset.heading, subheadings: preset.body, body: preset.body, accent: preset.heading }, roleOverrides: { pageTitle: { sizePt: 26 }, body: { sizePt: 11.5 }, date: { sizePt: 11 }, label: { sizePt: 9 } } },
    layoutOptions: { showPageNumbers: true },
    recipe: { items: [], ordering: "sequential", structure: [...(book.titlePage ? [titlePage(book)] : []), ...inBook.map(memorialStep)] },
  } as never) as ProductProject;
  const assets = new Map<string, ArtworkAsset>();
  const placements: ArtworkPlacement[] = [];
  for (const e of inBook) {
    printedMedia(e).forEach((m, i) => {
      const assetId = m.rotatedAssetId ?? m.assetId;
      const rotated = m.rotation === 90 || m.rotation === 270;
      if (!assets.has(assetId)) assets.set(assetId, { id: assetId, name: m.name, mime: m.mime, widthPx: rotated ? m.h : m.w, heightPx: rotated ? m.w : m.h, hasAlpha: false, bytes: 0, addedAt: "" });
      placements.push({ id: `${stepIdOf(e)}-photo-${i}`, use: "background", assetId, targets: [{ item: stepIdOf(e), nth: 0 }], fit: m.fit, crop: m.crop, opacity: 1, extent: "region", slot: `mem-photo-${i}` });
    });
  }
  const out = placements.length ? { ...project, artwork: { assets: [...assets.values()], placements } } : project;
  return id ? { ...out, id } : out;
}
