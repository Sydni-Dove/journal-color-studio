/**
 * EDITOR TABS AND AREAS (simplified 2027-01-02, docs/ux-simplification-map.md §3 and §10):
 *   Pages    which pages, the page you are viewing (layout, writing space, what's on it), size and printing
 *   Content  the words that fill the pages
 *   Design   Colors and looks (one palette for the whole product, interior and cover), Interior (fonts,
 *            background, decorations, lettering), Cover
 *   Assets   your own artwork
 *   Check    check the pages, then print or save a PDF; technical tools under Advanced
 * Each tab lists its areas with a one-line summary; one area is open at a time.
 */
import { useState, type ReactNode } from "react";

export type AreaId = "pages" | "data" | "layout" | "writing" | "add" | "artwork" | "style" | "interior" | "assets" | "setup" | "print" | "advanced";

export const AREAS: { id: AreaId; title: string; blurb: string }[] = [
  { id: "pages", title: "Page list", blurb: "Which pages are in this product and how often each one repeats" },
  { id: "layout", title: "This page", blurb: "How the page you are viewing is arranged" },
  { id: "writing", title: "Writing space", blurb: "Writing lines, tables, date lines and writing space" },
  { id: "add", title: "What's on this page", blurb: "Sections, prompts and extras on the page you are viewing" },
  { id: "setup", title: "Size and printing", blurb: "Page size, orientation, binding and printer for the whole product" },
  { id: "data", title: "Your content", blurb: "The words that fill your pages: devotional days, items, entries" },
  { id: "style", title: "Colors and looks", blurb: "One palette for the whole product, inside and cover; ready-made designs and saved looks" },
  { id: "interior", title: "Interior", blurb: "Fonts, background, decorations, banners and lettering for the inside pages" },
  { id: "artwork", title: "Cover", blurb: "The cover design and its wording, in the product's palette" },
  { id: "assets", title: "Your artwork", blurb: "Upload your own art and use it as a cover, background or illustration" },
  { id: "print", title: "Check and print", blurb: "Check the pages, then print or save a PDF" },
  { id: "advanced", title: "Advanced", blurb: "Exact measurements, page guides and fine placement" },
];

export type TabId = "pages" | "content" | "design" | "assets" | "check";
export const TABS: { id: TabId; title: string; blurb: string; areas: AreaId[] }[] = [
  { id: "pages", title: "Pages", blurb: "Which pages are in the product, the page you are viewing, and its size and printing", areas: ["pages", "layout", "writing", "add", "setup"] },
  { id: "content", title: "Content", blurb: "The words that fill your pages", areas: ["data"] },
  { id: "design", title: "Design", blurb: "One palette for the whole product, then the inside pages and the cover", areas: ["style", "interior", "artwork"] },
  { id: "assets", title: "Assets", blurb: "Your own artwork", areas: ["assets"] },
  { id: "check", title: "Check", blurb: "Check the pages, then print or save a PDF", areas: ["print", "advanced"] },
];
export const tabOfArea = (a: AreaId): TabId => TABS.find((t) => t.areas.includes(a))!.id;

const areaKey = (projectId: string) => `dove-product-studio:v1:editor-view:${projectId}`;
type View = { tab: TabId; area: AreaId | null };

/**
 * The tab and area in view, remembered per project in this browser (a convenience only; the work itself is
 * saved with the project as always). `start` opens an area instead: a Custom Page opens on "Add to page".
 */
export function useEditorView(projectId: string, start?: AreaId, fresh = false): [View, (tab: TabId) => void, (a: AreaId | null) => void] {
  const [view, setView] = useState<View>(() => {
    if (start) return { tab: tabOfArea(start), area: start };
    try {
      const v = JSON.parse(localStorage.getItem(areaKey(projectId)) ?? "null");
      if (v && TABS.some((t) => t.id === v.tab)) return { tab: v.tab, area: AREAS.some((a) => a.id === v.area) && tabOfArea(v.area) === v.tab ? v.area : null };
    } catch {
      /* storage unavailable or unreadable: start on Pages */
    }
    // A new product opens on its size and printer; a product already being made opens on its page list.
    return { tab: "pages", area: fresh ? "setup" : null };
  });
  const save = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(areaKey(projectId), JSON.stringify(next));
    } catch {
      /* storage unavailable: the view still changes */
    }
  };
  // Opening a tab shows its list of areas (Export, with one main area, opens it).
  const goTab = (tab: TabId) => save({ tab, area: tab === "check" ? "print" : tab === "content" ? "data" : tab === "assets" ? "assets" : null });
  const goArea = (area: AreaId | null) => save(area ? { tab: tabOfArea(area), area } : { tab: view.tab, area: null });
  return [view, goTab, goArea];
}

/** The five tabs, always shown above the settings (a bar along the bottom of the screen on a phone). */
export function EditorTabs({ tab, onTab, badges }: { tab: TabId; onTab: (t: TabId) => void; badges?: Partial<Record<TabId, string>> }) {
  return (
    <nav className="editor-tabs" aria-label="Editor sections">
      <div className="editor-tabs__list" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`editor-tab-${t.id}`}
            aria-selected={t.id === tab}
            aria-controls="editor-tabpanel"
            data-tab={t.id}
            className={`editor-tab${t.id === tab ? " editor-tab--current" : ""}`}
            onClick={() => onTab(t.id)}
          >
            <span className="editor-tab__title">{t.title}</span>
            {badges?.[t.id] && <span className="editor-tab__badge">{badges[t.id]}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
}

/** The list of a tab's areas, each with a one-line summary of what it holds for this product. */
export function AreaList({ summaries, onOpen, only }: { summaries: Partial<Record<AreaId, string>>; onOpen: (a: AreaId) => void; only?: AreaId[] }) {
  return (
    <nav className="area-list" aria-label="Settings">
      {AREAS.filter((a) => !only || only.includes(a.id)).map((a) => (
        <button key={a.id} type="button" className={`area-link${a.id === "advanced" ? " area-link--quiet" : ""}`} data-area={a.id} onClick={() => onOpen(a.id)}>
          <span className="area-link__text">
            <span className="area-link__title">{a.title}</span>
            <span className="area-link__summary">{summaries[a.id] ?? a.blurb}</span>
          </span>
          <span className="area-link__chevron" aria-hidden="true">›</span>
        </button>
      ))}
    </nav>
  );
}

/** One open area: a Back button to its tab's list, its title, then its settings. */
export function AreaView({ id, onBack, children, backLabel = "All settings" }: { id: AreaId; onBack?: () => void; children: ReactNode; backLabel?: string }) {
  const a = AREAS.find((x) => x.id === id)!;
  return (
    <section className="area" data-area={id} aria-label={a.title}>
      <div className="area__head">
        {onBack && <button type="button" className="btn btn--ghost area__back" onClick={onBack}>‹ {backLabel}</button>}
        <h2 className="area__title">{a.title}</h2>
        <p className="hint area__blurb">{a.blurb}</p>
      </div>
      {children}
    </section>
  );
}
