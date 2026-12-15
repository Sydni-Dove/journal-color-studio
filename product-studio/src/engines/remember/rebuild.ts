/**
 * Rebuilding a book (or a single memorial page) without losing editor work (refinement brief §2).
 *
 * Three things are kept apart:
 *   the generated project   what REMEMBER makes from the entries, their layouts and the book's style (assemble.ts);
 *   the saved project       that project as last edited in the Product Studio editor (fonts, colors, spacing,
 *                           backgrounds, decorations, picture crops and fits, page wording, pages added, duplicated
 *                           or reordered there);
 *   the generated state     what REMEMBER generated last time (book.generated / entry.page.generated).
 *
 * A three-way merge then decides, part by part:
 *   unchanged in the editor since last time  → REMEMBER's new version (a changed story, a new style);
 *   changed in the editor                    → the editor's version is kept (never overwritten);
 *   added in the editor                      → kept, in its place among the memorials.
 * Design settings merge setting by setting; pages block by block (title, story, captions, look …); pictures placement
 * by placement. Nothing is reset automatically: "Reset to template" (a page, or the whole book) is explicit.
 */
import { canonicalJson } from "../../persistence/cloud";
import type { ProductProject } from "../../types/project";
import type { BookNode, BookStep } from "../../types/recipe";
import type { ArtworkPlacement } from "../../types/artwork";
import type { GeneratedState, MemorialBook, MemorialEntry } from "./model";
import { assembleBook, stepIdOfItem } from "./assemble";
import { bookItems, entryTitle } from "./model";
import { resolveDocument } from "../document/resolve";

/** Project settings REMEMBER generates and the editor may change. */
const DESIGN_KEYS = ["name", "dimensions", "production", "colors", "typography", "spacing", "functionalPattern", "decorativeTheme", "backgroundTheme", "layoutOptions", "exportSettings", "wording"] as const;

const eq = (a: unknown, b: unknown) => canonicalJson(a ?? null) === canonicalJson(b ?? null);
const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** A short fingerprint (FNV-1a over the canonical JSON): enough to tell "changed since generated". */
export function fingerprint(v: unknown): string {
  const s = canonicalJson(v ?? null);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${h.toString(36)}.${s.length.toString(36)}`;
}

/** Three-way merge of one setting: mine (the editor's) wins wherever it was changed since base. */
export function merge3(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (eq(mine, base)) return theirs;
  if (eq(theirs, base)) return mine;
  if (plain(base) && plain(mine) && plain(theirs)) {
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs), ...Object.keys(base)])) {
      const v = merge3(base[k], mine[k], theirs[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return mine;
}

const stepMeta = (s: BookStep) => ({ module: s.module, layoutId: s.layoutId, cadence: s.cadence, start: s.start ?? null, title: s.title ?? null, copies: s.copies ?? null });
const isStep = (n: BookNode): n is BookStep => n.kind === "step";

/** What a generated project consisted of, part by part. */
export function stateOf(gen: ProductProject): GeneratedState {
  const parts: Record<string, string> = {};
  const order: string[] = [];
  for (const n of gen.recipe.structure ?? []) {
    if (!isStep(n)) continue;
    order.push(n.id);
    parts[`s:${n.id}:@`] = fingerprint(stepMeta(n));
    for (const b of n.promptSet?.blocks ?? []) parts[`s:${n.id}:${b.id}`] = fingerprint(b);
  }
  for (const p of gen.artwork?.placements ?? []) parts[`p:${p.id}`] = fingerprint(p);
  const design: Record<string, unknown> = {};
  for (const k of DESIGN_KEYS) design[k] = (gen as Record<string, unknown>)[k];
  return { design, parts, order };
}

export type RebuildResult = { project: ProductProject; state: GeneratedState; customized: string[] };

/**
 * Merge a freshly generated project with the saved one. `reset`: step ids to put back to their template (all of their
 * blocks and pictures), or "all" (every page and the book's design settings back to the template; pages the person
 * added in the editor are kept).
 */
export function mergeRebuild(gen: ProductProject, before: ProductProject | null, state: GeneratedState | undefined, reset: string[] | "all" = []): RebuildResult {
  const next = stateOf(gen);
  if (!before) return { project: gen, state: next, customized: [] };
  const resetAll = reset === "all";
  const resetIds = new Set(resetAll ? next.order : reset);
  const base = (key: string) => (state ? state.parts[key] : undefined);

  // Design settings, setting by setting. A project from before this merge existed: only its fonts were kept.
  const project: Record<string, unknown> = { ...before };
  for (const k of DESIGN_KEYS) {
    const mine = (before as Record<string, unknown>)[k], theirs = (gen as Record<string, unknown>)[k];
    if (resetAll) project[k] = theirs;
    else if (state) project[k] = merge3(state.design[k], mine, theirs);
    else project[k] = k === "typography" ? mine : theirs;
  }

  // Pages.
  const customized = new Set<string>();
  const genSteps = new Map((gen.recipe.structure ?? []).filter(isStep).map((s) => [s.id, s] as const));
  const merged = new Map<string, BookNode>();
  for (const [id, g] of genSteps) {
    const b = (before.recipe.structure ?? []).find((n) => n.id === id);
    if (!b || !isStep(b) || resetIds.has(id) || !state) {
      merged.set(id, g);
      continue;
    }
    const metaKept = base(`s:${id}:@`) !== undefined && fingerprint(stepMeta(b)) !== base(`s:${id}:@`) && !eq(stepMeta(b), stepMeta(g));
    const gBlocks = new Map((g.promptSet?.blocks ?? []).map((x) => [x.id, x] as const));
    const blocks = [];
    for (const bb of b.promptSet?.blocks ?? []) {
      const gb = gBlocks.get(bb.id);
      const was = base(`s:${id}:${bb.id}`);
      if (gb) {
        const kept = was !== undefined && fingerprint(bb) !== was && !eq(bb, gb);
        if (kept) customized.add(id);
        blocks.push(kept ? bb : gb);
        gBlocks.delete(bb.id);
      } else if (was === undefined) {
        blocks.push(bb); // added in the editor
        customized.add(id);
      } // else: REMEMBER no longer generates it (a removed picture's caption)
    }
    for (const [bid, gb] of gBlocks) if (base(`s:${id}:${bid}`) === undefined) blocks.push(gb);
    if (metaKept) customized.add(id);
    merged.set(id, { ...g, ...(metaKept ? stepMeta(b) : {}), promptSet: { ...(g.promptSet ?? {}), blocks } } as BookStep);
  }
  // Order: REMEMBER's order for its pages; pages added in the editor stay after the page they followed.
  const genOrder = [...genSteps.keys()];
  const genSet = new Set(genOrder);
  const anchored = new Map<string, BookNode[]>();
  let anchor = "^";
  for (const n of before.recipe.structure ?? []) {
    if (genSet.has(n.id)) { anchor = n.id; continue; }
    // Generated before but not now (a memorial taken out of the book): gone with it.
    if (state?.order.includes(n.id)) continue;
    const list = anchored.get(anchor) ?? [];
    list.push(n);
    anchored.set(anchor, list);
  }
  const structure: BookNode[] = [...(anchored.get("^") ?? [])];
  for (const id of genOrder) {
    structure.push(merged.get(id)!);
    structure.push(...(anchored.get(id) ?? []));
  }
  // Anchors that no longer exist: their pages go at the end (never lost).
  for (const [a, list] of anchored) if (a !== "^" && !genSet.has(a)) structure.push(...list);

  // Pictures, placement by placement.
  const genPl = new Map((gen.artwork?.placements ?? []).map((p) => [p.id, p] as const));
  const placements: ArtworkPlacement[] = [];
  const stepOfPl = (pid: string) => genOrder.find((s) => pid.startsWith(`${s}-photo-`));
  for (const p of before.artwork?.placements ?? []) {
    const g = genPl.get(p.id);
    const was = base(`p:${p.id}`);
    const sid = stepOfPl(p.id);
    if (g) {
      const kept = !!state && !resetIds.has(sid ?? "") && was !== undefined && fingerprint(p) !== was && !eq(p, g);
      if (kept && sid) customized.add(sid);
      placements.push(kept ? p : g);
      genPl.delete(p.id);
    } else if (was === undefined && !(state?.order ?? []).some((s) => p.id.startsWith(`${s}-photo-`) && !genSet.has(s))) {
      placements.push(p); // the editor's own artwork
    }
  }
  for (const [pid, g] of genPl) if (base(`p:${pid}`) === undefined || resetIds.has(stepOfPl(pid) ?? "")) placements.push(g);
  const used = new Set(placements.map((p) => p.assetId));
  const assets = [...new Map([...(before.artwork?.assets ?? []), ...(gen.artwork?.assets ?? [])].map((a) => [a.id, a] as const)).values()].filter((a) => used.has(a.id));

  const out = {
    ...(project as ProductProject),
    id: before.id,
    createdAt: before.createdAt,
    recipe: { ...gen.recipe, structure },
    ...(placements.length || before.artwork ? { artwork: { assets, placements } } : {}),
  } as ProductProject;
  return { project: out, state: next, customized: [...customized] };
}

/** The contents page's lines from a resolved book: each memorial and section with the page it starts on. */
function contentsOf(project: ProductProject, book: MemorialBook, entries: MemorialEntry[]): string {
  const doc = resolveDocument(project);
  const first = new Map<string, number>();
  doc.recipe.pages.forEach((p) => { if (p.recipeItemId && !first.has(p.recipeItemId)) first.set(p.recipeItemId, p.pageNumber); });
  const byId = new Map(entries.map((e) => [e.id, e] as const));
  return bookItems(book).flatMap((it) => {
    const page = first.get(stepIdOfItem(it));
    if (page === undefined) return [];
    if (it.kind === "entry") { const e = byId.get(it.entryId!); return e ? [`${entryTitle(e)}\t${page}\t0`] : []; }
    if (it.kind === "divider" || it.kind === "chapter") return [`${it.title || "Section"}\t${page}\t1`];
    return [];
  }).join("\n");
}

/** The project to open for a book: generated, merged with the saved one, contents page numbered. */
export function rebuildBook(book: MemorialBook, entries: MemorialEntry[], before: ProductProject | null, reset: string[] | "all" = []): RebuildResult {
  const hasContents = bookItems(book).some((i) => i.kind === "contents");
  let gen = assembleBook(book, entries, book.projectId);
  let r = mergeRebuild(gen, before, book.generated, reset);
  if (hasContents) {
    gen = assembleBook(book, entries, book.projectId, contentsOf(r.project, book, entries));
    r = mergeRebuild(gen, before, book.generated, reset);
  }
  return r;
}
