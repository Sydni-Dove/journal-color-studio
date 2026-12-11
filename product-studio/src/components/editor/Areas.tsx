/**
 * EDITOR TABS AND AREAS — three tabs that are always visible, in any order:
 *   Pages   what pages are in the product, its content, the page you are viewing, and the product's size and printer
 *   Design  colors and fonts, saved looks, and the cover with all its artwork (cover design, your uploaded
 *           artwork, backgrounds and decorations) in one place, as Sydni asked on 2026-12-11
 *   Export  check the pages, then print or save a PDF; technical tools under Advanced
 * Each tab lists its areas with a one-line summary; one area is open at a time (a drill-down on phone and
 * desktop alike). There is no forced order and no Next button. The full map of where each control lives is
 * docs/editor-inventory.md.
 */
import { useState, type ReactNode } from "react";

export type AreaId = "pages" | "data" | "layout" | "writing" | "add" | "artwork" | "style" | "setup" | "print" | "advanced";

export const AREAS: { id: AreaId; title: string; blurb: string }[] = [
  { id: "pages", title: "Page list", blurb: "Which pages are in this product and how often each one repeats" },
  { id: "data", title: "Your content", blurb: "The words that fill your pages: devotional days, items, entries" },
  { id: "layout", title: "Page layout", blurb: "How the page you are viewing is arranged" },
  { id: "writing", title: "Writing space", blurb: "Writing lines, tables and writing space" },
  { id: "add", title: "Add to page", blurb: "Sections, prompts and extras on the page you are viewing" },
  { id: "setup", title: "Size, binding and printer", blurb: "Page size, orientation, binding and printer for the whole product" },
  { id: "style", title: "Colors and fonts", blurb: "Palette, fonts, ready-made designs and saved looks" },
  { id: "artwork", title: "Cover and artwork", blurb: "The cover, your own artwork, backgrounds and decorations" },
  { id: "print", title: "Check and print", blurb: "Check the pages, then print or save a PDF" },
  { id: "advanced", title: "Advanced", blurb: "Exact measurements, page guides and fine placement" },
];

export type TabId = "pages" | "design" | "export";
export const TABS: { id: TabId; title: string; blurb: string; areas: AreaId[] }[] = [
  { id: "pages", title: "Pages", blurb: "What's in the product, its content, and how each page is set up", areas: ["pages", "data", "layout", "writing", "add", "setup"] },
  { id: "design", title: "Design", blurb: "Colors, fonts, saved looks, and the cover with its artwork", areas: ["style", "artwork"] },
  { id: "export", title: "Export", blurb: "Check the pages, then print or save a PDF", areas: ["print", "advanced"] },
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
  const goTab = (tab: TabId) => save({ tab, area: tab === "export" ? "print" : null });
  const goArea = (area: AreaId | null) => save(area ? { tab: tabOfArea(area), area } : { tab: view.tab, area: null });
  return [view, goTab, goArea];
}

/** The three tabs, always shown above the settings (a bar along the bottom of the screen on a phone). */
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
