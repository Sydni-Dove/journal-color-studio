/**
 * STUDIO HOME (simplified, 2027-01-02; docs/ux-simplification-map.md §1): Continue working, one New product
 * button, My products (projects, coloring books and cover sets) with search, type filter, sort and archive,
 * Recent exports, and one AI and prompts entry. Creating starts on its own screen (`CreateStart`).
 */
import { useMemo, useState, type ReactNode } from "react";
import { PRODUCT_TYPES } from "../../presets/products/productTypes";
import { PRODUCT_FAMILIES, type ProductFamilyId, type WizardStart } from "../../presets/products/productFamilies";
import { findSizePreset } from "../../presets/sizes/sizePresets";
import type { ProjectSummary } from "../../persistence/projectStore";
import { archivedSet, isArchived, recentExports, setArchived, type HomeKind } from "../../persistence/homeLists";

export type ProjectMeta = { pages: number; pad: boolean; sheets?: number; book: boolean } | null;

type Props = {
  projects: ProjectSummary[];
  meta: (id: string) => ProjectMeta;
  /** New product: the "What are you making?" screen. */
  onNew: () => void;
  /** AI and prompts: documents into pages, cover and illustration prompts, saved prompts. */
  onAiPrompts?: () => void;
  /** Saved coloring books, newest first. */
  books?: { id: string; name: string; scenes: number; updatedAt: string }[];
  onOpenBook?: (id: string) => void;
  onDeleteBook?: (id: string) => void;
  /** Cover Studio sets (a cover with its coordinated products). */
  coverSets?: { id: string; name: string; items: number; updatedAt: string }[];
  onOpenCoverSet?: (id: string) => void;
  onDeleteCoverSet?: (id: string) => void;
  onOpen: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDuplicateAsVariant: (id: string) => void;
  onDelete: (id: string) => void;
  now?: Date;
  /** Online saving (sign in / status), shown in the account menu. */
  account?: React.ReactNode;
};

const RECENT = 4;

/** "What would you like to create?": finished products first. Each card opens that product's guided flow. */
type CreateCard = { id: string; label: string; blurb: string; glyph: ProductFamilyId | "coloring" | "storybook" | "cover"; family?: ProductFamilyId; action?: "coloring" | "cover" | "lettering" | "fit" | "feeler"; start?: WizardStart; next?: string; group?: "lettering"; featured?: boolean };
const familyStart = (id: ProductFamilyId) => {
  const f = PRODUCT_FAMILIES.find((x) => x.id === id);
  return f?.status === "ready" ? f.start : undefined;
};
const CREATE: CreateCard[] = [
  { id: "coloring-book", label: "Coloring Book", blurb: "Characters, scenes, black-and-white pages, Bible verses if you want them, a full-color cover, and print-ready files.", glyph: "coloring", action: "coloring", featured: true },
  { id: "activity-book", label: "Activity Book", blurb: "Worksheets with prompts, tables, drawing boxes and answer space.", glyph: "worksheet", family: "worksheet", start: familyStart("worksheet") },
  { id: "journal", label: "Journal", blurb: "Guided writing, reflection, lined, dot-grid and free-writing pages.", glyph: "journal", family: "journal", start: familyStart("journal") },
  { id: "workbook", label: "Workbook", blurb: "Lessons with guided exercises and response space.", glyph: "workbook", family: "workbook", start: familyStart("workbook"), next: PRODUCT_FAMILIES.find((f) => f.id === "workbook")?.nextNote },
  { id: "planner", label: "Planner", blurb: "Monthly, weekly, daily and yearly planning pages.", glyph: "planner", family: "planner", start: familyStart("planner") },
  { id: "book-cover", label: "Book Cover", blurb: "A cover on its own: artwork instructions with the exact print size, spine and bleed.", glyph: "cover", action: "cover" },
  { id: "feeler-journal", label: "The Feeler Journal", blurb: "Dove Expressions’ discernment journal: teaching, samples, trackers and guided entries with margin prompts. Switch sizes and entry count, then print.", glyph: "journal", action: "feeler" },
  { id: "bubble-lettering", label: "Bubble Lettering", blurb: "Words as coloring-page lettering: black outline, white inside. Copy the look of lettering you already have, then export SVG or PNG or put it on a page.", glyph: "coloring", action: "lettering", group: "lettering" },
  { id: "fit-art", label: "Fit Art to Page", blurb: "Scale and centre any art (lettering, borders, frames, coloring pictures) inside your page margins, without stretching it.", glyph: "cover", action: "fit", group: "lettering" },
  { id: "custom", label: "Other / Custom Product", blurb: "Start blank, then add the pages you need.", glyph: "custom", family: "custom", start: familyStart("custom") },
];

export function relativeTime(iso: string, now = new Date()): string {
  const t = new Date(iso).getTime();
  const s = Math.max(0, (now.getTime() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 2 * 86400) return "yesterday";
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** Small line glyphs per family (studio UI, not product art). */
const GLYPH: Partial<Record<ProductFamilyId | "coloring" | "storybook" | "cover", ReactNode>> = {
  planner: (
    <>
      <rect x="5" y="7" width="22" height="20" rx="2" />
      <path d="M5 13h22M11 4v6M21 4v6M10 18h4M18 18h4M10 22h4" />
    </>
  ),
  journal: (
    <>
      <path d="M8 5h15a2 2 0 0 1 2 2v20H10a2 2 0 0 1-2-2z" />
      <path d="M8 25a2 2 0 0 1 2-2h15M13 10h8M13 14h8" />
    </>
  ),
  devotional: (
    <>
      <path d="M16 8c-3-2-7-2-10 0v18c3-2 7-2 10 0 3-2 7-2 10 0V8c-3-2-7-2-10 0z" />
      <path d="M16 8v18M21 12v6M18 14.5h6" />
    </>
  ),
  workbook: (
    <>
      <rect x="6" y="5" width="20" height="22" rx="2" />
      <path d="M10 11h2M14 11h8M10 16h2M14 16h8M10 21h2M14 21h8" />
    </>
  ),
  worksheet: (
    <>
      <path d="M8 4h12l5 5v19H8z" />
      <path d="M20 4v5h5M12 15h9M12 19h9M12 23h6" />
    </>
  ),
  notepad: (
    <>
      <rect x="7" y="8" width="18" height="19" rx="1.5" />
      <path d="M7 11h18M11 16h10M11 20h10M11 24h6M9 8V6h14v2" />
    </>
  ),
  deskpad: (
    <>
      <rect x="3" y="8" width="26" height="17" rx="1.5" />
      <path d="M3 12h26M9 12v13M15 12v13M21 12v13" />
    </>
  ),
  inventory: (
    <>
      <rect x="5" y="6" width="22" height="21" rx="1.5" />
      <path d="M5 11h22M11 11v16M5 16h22M5 21h22M8 14h.1M8 19h.1M8 24h.1" />
    </>
  ),
  tracker: (
    <>
      <rect x="5" y="5" width="22" height="22" rx="2" />
      <path d="M10 11h12M10 16h12M10 21h12M8 11h.1M8 16h.1M8 21h.1" />
    </>
  ),
  coloring: (
    <>
      <path d="M8 5h15a2 2 0 0 1 2 2v20H10a2 2 0 0 1-2-2z" />
      <path d="M13 17c0-3 2-5 4.5-5s4.5 2 4.5 5-2 5-4.5 5-4.5-2-4.5-5zM17.5 12v-2M13 21l-2 2" />
    </>
  ),
  storybook: (
    <>
      <path d="M16 8c-3-2-7-2-10 0v18c3-2 7-2 10 0 3-2 7-2 10 0V8c-3-2-7-2-10 0z" />
      <path d="M16 8v18M9 13l2-2 2 2M19 14h4" />
    </>
  ),
  cover: (
    <>
      <rect x="8" y="4" width="16" height="24" rx="1.5" />
      <path d="M11 9h10M11 12h7M12 24l4-6 4 6" />
    </>
  ),
  custom: (
    <>
      <rect x="6" y="6" width="20" height="20" rx="2" strokeDasharray="3 3" />
      <path d="M16 11v10M11 16h10" />
    </>
  ),
};

function Glyph({ id }: { id: ProductFamilyId | "coloring" | "storybook" | "cover" }) {
  return (
    <svg className="family-glyph" viewBox="0 0 32 32" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {GLYPH[id]}
    </svg>
  );
}

function describe(p: ProjectSummary, m: ProjectMeta): string {
  const size = findSizePreset(p.sizePresetId)?.label ?? p.sizePresetId;
  const type = m?.book ? "Planner + Journal book" : (PRODUCT_TYPES[p.productType]?.label ?? p.productType);
  const pages = !m ? "" : m.pad ? ` · ${m.sheets ? `${m.sheets} sheets, ` : ""}one master sheet` : ` · ${m.pages} page${m.pages === 1 ? "" : "s"}`;
  return `${type} · ${size}${pages}`;
}

type CreateProps = {
  onStart: (start?: WizardStart) => void;
  onBack: () => void;
  onColoringBook?: () => void;
  onCovers?: () => void;
  onLettering?: () => void;
  onFitArt?: () => void;
  onFeeler?: () => void;
};

/** NEW PRODUCT, step 1 "What are you making?": every product type and tool that starts something new. */
export function CreateStart({ onStart, onBack, onColoringBook, onCovers, onLettering, onFitArt, onFeeler }: CreateProps) {
  const card = (c: CreateCard) => {
    const go = c.action === "coloring" ? onColoringBook : c.action === "cover" ? onCovers : c.action === "lettering" ? onLettering : c.action === "fit" ? onFitArt : c.action === "feeler" ? onFeeler : c.start ? () => onStart(c.start) : undefined;
    if (!go) return null;
    return (
      <button key={c.id} type="button" className={`family-card${c.featured ? " family-card--featured" : ""}`} onClick={go} data-create={c.id}>
        <Glyph id={c.glyph} />
        <span className="family-card__label">{c.label}</span>
        <span className="family-card__blurb">{c.blurb}</span>
      </button>
    );
  };
  return (
    <>
      <header className="topbar">
        <button className="btn btn--ghost" onClick={onBack}>‹ Home</button>
        <span className="spacer" />
      </header>
      <div className="page-shell home">
        <p className="home-eyebrow">New product · step 1 of 4</p>
        <h1 id="h-create">What are you making?</h1>
        <p className="hint">Choose the finished product. Next you pick a template, a size and printer, and a name. You can change all of it later.</p>
        <div className="family-grid create-grid" data-testid="create-grid">{CREATE.filter((c) => !c.group).map(card)}</div>
        <h2 className="more-types">More product types</h2>
        <div className="family-grid">
          {PRODUCT_FAMILIES.filter((f) => !["journal", "planner", "workbook", "custom"].includes(f.id) && f.status === "ready").map((f) => (
            <button key={f.id} type="button" className="family-card" onClick={() => onStart(f.start)} data-create={`family-${f.id}`}>
              <Glyph id={f.id} />
              <span className="family-card__label">{f.label}</span>
              <span className="family-card__blurb">{f.blurb}</span>
            </button>
          ))}
        </div>
        <h2 className="more-types">Lettering and art</h2>
        <p className="hint">On their own here, or inside any product under Design → Fonts and lettering.</p>
        <div className="family-grid">{CREATE.filter((c) => c.group === "lettering").map(card)}</div>
      </div>
    </>
  );
}

type Item = { kind: HomeKind; id: string; name: string; type: string; detail: string; updatedAt: string };
const SORTS = { edited: "Last edited", name: "Name A–Z" } as const;
const KIND_LABEL: Record<HomeKind, string> = { project: "Product", "coloring-book": "Coloring book", "cover-set": "Cover set" };

export function ProjectList({ projects, meta, onNew, onAiPrompts, books = [], onOpenBook, onDeleteBook, coverSets = [], onOpenCoverSet, onDeleteCoverSet, onOpen, onDuplicate, onDuplicateAsVariant, onDelete, now, account }: Props) {
  const metas = useMemo(() => new Map(projects.map((p) => [p.id, meta(p.id)])), [projects, meta]);
  const [archived, setArchivedState] = useState(() => archivedSet());
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState<keyof typeof SORTS>("edited");
  const [showArchived, setShowArchived] = useState(false);
  const exportsList = useMemo(() => recentExports().filter((e) => projects.some((p) => p.id === e.projectId)).slice(0, 5), [projects]);

  const items: Item[] = [
    ...projects.map((p): Item => {
      const m = metas.get(p.id) ?? null;
      return { kind: "project", id: p.id, name: p.name, type: m?.book ? "Planner + Journal book" : (PRODUCT_TYPES[p.productType]?.label ?? p.productType), detail: describe(p, m), updatedAt: p.updatedAt };
    }),
    ...books.map((b): Item => ({ kind: "coloring-book", id: b.id, name: b.name, type: "Coloring book", detail: `Coloring book · ${b.scenes} page${b.scenes === 1 ? "" : "s"}`, updatedAt: b.updatedAt })),
    ...coverSets.map((c): Item => ({ kind: "cover-set", id: c.id, name: c.name || "Unnamed cover set", type: "Cover set", detail: `Cover set · ${c.items} product${c.items === 1 ? "" : "s"}`, updatedAt: c.updatedAt })),
  ];
  const live = items.filter((i) => !isArchived(archived, i.kind, i.id));
  const recent = [...live].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, RECENT);
  const types = [...new Set(items.map((i) => i.type))].sort();
  const q = query.trim().toLowerCase();
  const shown = items
    .filter((i) => isArchived(archived, i.kind, i.id) === showArchived)
    .filter((i) => type === "all" || i.type === type)
    .filter((i) => !q || i.name.toLowerCase().includes(q) || i.type.toLowerCase().includes(q))
    .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt)));
  const archivedCount = items.filter((i) => isArchived(archived, i.kind, i.id)).length;

  const open = (i: Item) => (i.kind === "project" ? onOpen(i.id) : i.kind === "coloring-book" ? onOpenBook?.(i.id) : onOpenCoverSet?.(i.id));
  const archive = (i: Item, v: boolean) => setArchivedState(setArchived(i.kind, i.id, v));
  const remove = (i: Item) => {
    if (!window.confirm(`Delete “${i.name}”? This cannot be undone.${i.kind === "coloring-book" ? " (Its pictures stay on this device for other books that use them.)" : ""}`)) return;
    if (i.kind === "project") onDelete(i.id);
    else if (i.kind === "coloring-book") onDeleteBook?.(i.id);
    else onDeleteCoverSet?.(i.id);
    archive(i, false);
  };
  const menu = (i: Item) => (
    <details className="item-menu">
      <summary className="btn" aria-label={`More for ${i.name}`}>…</summary>
      <div className="item-menu__list" role="menu">
        {i.kind === "project" && <button type="button" className="btn btn--ghost" role="menuitem" onClick={() => onDuplicate(i.id)}>Duplicate</button>}
        {i.kind === "project" && <button type="button" className="btn btn--ghost" role="menuitem" onClick={() => onDuplicateAsVariant(i.id)}>Duplicate as a new look</button>}
        {isArchived(archived, i.kind, i.id)
          ? <button type="button" className="btn btn--ghost" role="menuitem" onClick={() => archive(i, false)}>Unarchive</button>
          : <button type="button" className="btn btn--ghost" role="menuitem" onClick={() => archive(i, true)}>Archive</button>}
        <button type="button" className="btn btn--ghost btn--danger" role="menuitem" onClick={() => remove(i)}>Delete</button>
      </div>
    </details>
  );

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">D</span>
          <span>Product Studio</span>
        </div>
        <span className="spacer" />
        <button className="btn btn--primary" onClick={onNew} data-testid="new-product">New product</button>
        {onAiPrompts && <button className="btn" onClick={onAiPrompts} data-testid="open-ai-prompts">AI and prompts</button>}
        <details className="account-menu">
          <summary className="btn" data-testid="account-menu">Account</summary>
          <div className="account-menu__panel">
            {account}
            <p className="hint build-stamp" data-testid="build">About this version: {__BUILD__}</p>
          </div>
        </details>
      </header>
      <div className="page-shell home">
        <h1 className="visually-hidden">Dove Expressions Product Studio</h1>
        {recent.length > 0 ? (
          <section aria-labelledby="h-continue">
            <h2 id="h-continue">Continue working</h2>
            <div className="recent-grid">
              {recent.map((i) => (
                <div key={`${i.kind}-${i.id}`} className="card recent-card" data-item={i.id} data-kind={i.kind} data-book={i.kind === "coloring-book" ? i.id : undefined}>
                  <h3>{i.name}</h3>
                  <p>{i.detail}</p>
                  <p className="recent-card__time">Edited {relativeTime(i.updatedAt, now)}</p>
                  <div className="card-actions"><button className="btn btn--primary" onClick={() => open(i)}>Open</button></div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="card home-welcome" aria-labelledby="h-welcome">
            <h2 id="h-welcome">Your studio is ready</h2>
            <p>Choose a product and a template, and the studio works out the measurements from the page size, binding and printer. Colors, fonts and pages can be changed at any time.</p>
            <div className="card-actions"><button className="btn btn--primary" onClick={onNew}>New product</button></div>
          </section>
        )}

        {items.length > 0 && (
          <section aria-labelledby="h-all">
            <h2 id="h-all">My products · {live.length}</h2>
            <div className="home-filters">
              <label className="field"><span>Search</span><input type="search" aria-label="Search my products" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or type" /></label>
              <label className="field"><span>Type</span>
                <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="all">All types</option>
                  {types.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="field"><span>Sort</span>
                <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}>
                  {Object.entries(SORTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              {(archivedCount > 0 || showArchived) && (
                <label className="check"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> <span>Show archived ({archivedCount})</span></label>
              )}
            </div>
            <div className="project-rows">
              {shown.map((i) => (
                <div key={`${i.kind}-${i.id}`} className="card project-row" data-item={i.id} data-kind={i.kind} data-book={i.kind === "coloring-book" ? i.id : undefined}>
                  <div className="project-row__main">
                    <h3>{i.name}</h3>
                    <p>{i.detail} · edited {relativeTime(i.updatedAt, now)}{i.kind !== "project" ? ` · ${KIND_LABEL[i.kind]}` : ""}</p>
                  </div>
                  <div className="card-actions">
                    <button className="btn btn--primary" onClick={() => open(i)}>Open</button>
                    {menu(i)}
                  </div>
                </div>
              ))}
              {!shown.length && <p className="hint">{showArchived ? "Nothing archived matches." : "Nothing matches. Clear the search or choose All types."}</p>}
            </div>
          </section>
        )}

        {exportsList.length > 0 && (
          <section aria-labelledby="h-exports">
            <h2 id="h-exports">Recent exports</h2>
            <ul className="recent-exports">
              {exportsList.map((e) => (
                <li key={`${e.projectId}-${e.at}`}>
                  <button type="button" className="btn btn--ghost" onClick={() => onOpen(e.projectId)}>{e.name}</button>
                  <span className="hint"> · {e.what} · {relativeTime(e.at, now)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/** AI AND PROMPTS: one place, named by what you get. Every prompt mode and the saved prompts stay. */
export function AiPromptsHub({ onBack, onGenerate, onCovers, onPrompts }: { onBack: () => void; onGenerate: () => void; onCovers: () => void; onPrompts: () => void }) {
  const tile = (title: string, blurb: string, go: () => void, id: string) => (
    <button type="button" className="quick-action" onClick={go} data-ai={id}>
      <strong>{title}</strong>
      <span>{blurb}</span>
    </button>
  );
  return (
    <>
      <header className="topbar">
        <button className="btn btn--ghost" onClick={onBack}>‹ Home</button>
        <span className="spacer" />
      </header>
      <div className="page-shell home">
        <h1>AI and prompts</h1>
        <div className="quick-list">
          {tile("Make pages from my document", "AI builds a journal, workbook or devotional's pages from your own document or idea. Your wording is kept.", onGenerate, "document")}
          {tile("Cover and illustration prompts", "Artwork instructions for covers, interior art, characters and coordinated sets, with the exact print size.", onCovers, "covers")}
          {tile("My saved prompts", "Every prompt you have made, by book and cover set, to copy or download again.", onPrompts, "saved")}
        </div>
      </div>
    </>
  );
}
