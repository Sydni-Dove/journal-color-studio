import { ScripturePermissions } from "./ScripturePermissions";
import { LUXE_TITLE_FONT } from "../../presets/coverLuxe";
import { BUBBLE_FONT } from "../../layouts/book/coloringLettering";
import { MOMMY_SCRIPT_FONT } from "../../layouts/book/devotionalMommy";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { PanelResizer, usePanelWidth } from "./PanelResizer";
import { compositionFor, contentGeometryFor, geometryFor, resolveDocument, solvePage, type ResolvedDocument } from "../../engines/document/resolve";
import { planDecoration } from "../../themes/decorationPlan";
import { computeUsage } from "../../engines/document/usage";
import { createCanvasMeasurer, heuristicMeasurer, setLayoutMeasurer } from "../../engines/typography/textMeasure";
import { finalizeReport, validatePage, validateProductLevel } from "../../engines/validation/validate";
import type { ProductProject } from "../../types/project";
import { useFontFacesLoaded, useFontLoader } from "../../utils/useFontLoader";
import { DEBUG_ALL, DEBUG_LABELS, DEBUG_OFF, type DebugFlags } from "../debug/DebugOverlay";
import { GeometryInfo } from "../debug/GeometryInfo";
import { ExportDialog, IssueList } from "../export/ExportDialog";
import { PagePreview, visibleIndices } from "../preview/PagePreview";
import { StationeryPanel } from "./StationeryPanel";
import { moveNode } from "../../engines/recipe/bookEdit";
import { ListPagePanel } from "./ListPagePanel";
import { BackgroundPanel, ColorPanel, DecorationPanel, LayoutPanel, PatternPanel, SavedLookBanner, SpacingPanel, TablesPanel, TextPlacementPanel, TypographyPanel, VariantsPanel, WordingPanel, WritingTitlePanel } from "./DesignPanels";
import type { BookNode } from "../../types/recipe";
import { PagesPanel, PlannerSetupPanel, ProductPanel, ProductionPanel } from "./ProductionPanels";
import { BookOutlinePanel, BookStructurePanel, CoverDesignPanel, ThisPagePanel } from "./BookPanels";
import { PagesBuilder } from "./PagesBuilder";
import { DataPanel, dataSummary } from "./DataPanel";
import { LayoutAssistant } from "./LayoutAssistant";
import { withDevotionalStructure } from "../../presets/devotionalStructures";
import { refitAfterEdit } from "../../engines/recipe/fitRows";
import { DesignPresetsPanel } from "./DesignPresetsPanel";
import { AreaList, AreaView, EditorTabs, TABS, useEditorView, type AreaId, type TabId } from "./Areas";
import { describeSave } from "./saveStatus";
import type { CloudStatus } from "../../app/useCloud";
import { activeLook } from "../../engines/document/lookColors";
import { ArtworkPanel } from "./ArtworkPanel";
import { ThisPageHeading, AddToPageHint } from "./ThisPage";
import { pageInfo } from "../../engines/document/pageInfo";
import { findPalette } from "../../presets/themes/palettes";
import { SIZE_PRESETS } from "../../presets/sizes/sizePresets";
import { BINDING_PROFILES } from "../../presets/bindingProfiles/bindingProfiles";
import { Section, type EditorNav } from "./ui";
import { getLayout } from "../../layouts/registry";
import { bookSteps } from "../../engines/recipe/bookRecipe";
import { structureFromItems } from "../../engines/recipe/bookEdit";
import { duplicatePage } from "../../engines/recipe/pageDesigns";

/** A page built from sections (a custom page or one made from a saved design): edited in "Add to page". */
function isComposedStep(project: ProductProject, id: string): boolean {
  const s = bookSteps(project.recipe.structure ?? []).find((x) => x.step.id === id)?.step;
  return !!s && (s.module === "custom" || !!s.designId);
}

/** What the page check in the top bar means (its tooltip, and the text in Export → Check and print). */
export const PAGE_CHECK_HELP =
  "Page check looks at the page you are viewing and its facing page. It finds text that doesn't fit, items too close to the cut edge and other print problems. The whole product is checked again when you export.";
/** The page check's label when it finds nothing. */
export const PAGE_CHECK_OK = "No problems on this page";

/** Changes closer together than this are one undo step. */
const HISTORY_GROUP_MS = 700;
/** Undo steps kept per project while it is open. */
const HISTORY_LIMIT = 100;

type Props = {
  /** Design → Interior → Lettering and art: open Bubble Lettering or Fit Art to Page (they put the result on a copy). */
  onLettering?: () => void;
  onFitArt?: () => void;
  project: ProductProject;
  onChange: (p: ProductProject) => void;
  onBack: () => void;
  saveStatus: "saved" | "saving" | "error";
  /** Where the project is saved beyond this device ("Saved online", "On this device only"…). Kept for callers that pass a label only. */
  cloudLabel?: string;
  /** Online saving's state: makes the save status say exactly where and when the work was saved. */
  cloudStatus?: CloudStatus;
  /** Try the online save again (offered when it failed or the device was offline). */
  onRetrySave?: () => void;
  /** Open with the print / export dialog showing (a Coloring Book's "Export"). */
  startInExport?: boolean;
  /** The back button's label (default "‹ Projects"). */
  backLabel?: string;
};

function tryResolve(p: ProductProject): { doc: ResolvedDocument | null; error: string | null } {
  try {
    return { doc: resolveDocument(p), error: null };
  } catch (e) {
    return { doc: null, error: (e as Error).message };
  }
}

export function Editor({ project, onChange, onBack, saveStatus, cloudLabel, cloudStatus, onRetrySave, startInExport = false, backLabel = "‹ Projects", onLettering, onFitArt }: Props) {
  // Preview: the page alone, without the settings panel (the same settings come back with one tap).
  const [previewOnly, setPreviewOnly] = useState(false);
  // Open on the first real page (spread products start with a filler page).
  const [index, setIndex] = useState(() => {
    try {
      return Math.max(0, resolveDocument(project).recipe.pages.findIndex((p) => !p.filler));
    } catch {
      return 0;
    }
  });
  const [debug, setDebug] = useState<DebugFlags>(DEBUG_OFF);
  const [exporting, setExporting] = useState(startInExport);
  const panel = usePanelWidth();
  const panelRef = useRef<HTMLElement>(null);
  // When the work was last saved here and online (shown as "Saved online 2:41 pm").
  const [localAt, setLocalAt] = useState<Date | null>(null);
  const [cloudAt, setCloudAt] = useState<Date | null>(null);
  useEffect(() => {
    if (saveStatus === "saved") setLocalAt(new Date());
  }, [saveStatus]);
  useEffect(() => {
    if (cloudStatus === "saved") setCloudAt(new Date());
  }, [cloudStatus]);
  // The Neutral Cheetah Luxe script is always loaded: covers and dividers in that design use it for their title.
  // Fonts chosen for one heading or one kind of title load too (not only the Style fonts).
  const ownFonts = useMemo(() => {
    const out = new Set<string>([LUXE_TITLE_FONT]);
    if (project.layoutOptions.writingTitle?.font) out.add(project.layoutOptions.writingTitle.font);
    const walk = (ns: BookNode[]) =>
      ns.forEach((n) => {
        if (n.kind === "group") return walk(n.children);
        // A coloring page in bubble letters draws its words in the bubble font.
        if (n.layoutId === "coloring-lettering") out.add(BUBBLE_FONT);
        // A Devotional Spread's Mommy page: its declaration in script (or bubble letters).
        if (n.layoutId === "devotional-mommy") out.add(MOMMY_SCRIPT_FONT).add(BUBBLE_FONT);
        n.promptSet?.blocks.forEach((b) => b.headingFont && out.add(b.headingFont));
      });
    walk(project.recipe.structure ?? []);
    for (const d of project.pageDesigns ?? []) d.promptSet.blocks.forEach((b) => b.headingFont && out.add(b.headingFont));
    return [...out];
  }, [project.layoutOptions.writingTitle?.font, project.recipe.structure, project.pageDesigns]);
  const [fontRetry, setFontRetry] = useState(0);
  const fontsReady = useFontLoader(project.typography.fonts, ownFonts, fontRetry);
  const facesLoaded = useFontFacesLoaded();

  // UNDO / REDO — every change the editor makes goes through `update`, so the history lives here.
  // Quick successive changes (typing a word, a stepper held down) count as one step.
  const past = useRef<ProductProject[]>([]);
  const future = useRef<ProductProject[]>([]);
  const lastChange = useRef(0);
  const historyOf = useRef(project.id);
  const [, setHistoryTick] = useState(0);
  if (historyOf.current !== project.id) {
    historyOf.current = project.id;
    past.current = [];
    future.current = [];
  }
  const update = useCallback(
    (fn: (p: ProductProject) => ProductProject) => {
      // Page-filling tables and records follow the page: refit in the same edit when the room on their page changed.
      const next = { ...refitAfterEdit(project, fn(project)), updatedAt: new Date().toISOString() };
      const now = Date.now();
      if (!past.current.length || now - lastChange.current > HISTORY_GROUP_MS) {
        past.current.push(project);
        if (past.current.length > HISTORY_LIMIT) past.current.shift();
      }
      lastChange.current = now;
      future.current = [];
      setHistoryTick((t) => t + 1);
      onChange(next);
    },
    [project, onChange],
  );
  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(project);
    lastChange.current = 0;
    setHistoryTick((t) => t + 1);
    onChange({ ...prev, updatedAt: new Date().toISOString() });
  }, [project, onChange]);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(project);
    lastChange.current = 0;
    setHistoryTick((t) => t + 1);
    onChange({ ...next, updatedAt: new Date().toISOString() });
  }, [project, onChange]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      // Inside a text box the browser's own undo edits the text being typed.
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || (t.tagName === "INPUT" && !["checkbox", "radio", "button", "range", "color"].includes((t as HTMLInputElement).type)) || t.tagName === "TEXTAREA")) return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // Layouts fit headings with the same real glyph metrics the live check uses, once the fonts have loaded
  // (and again whenever another face finishes loading, so nothing stays measured with a fallback's widths).
  const layoutMeasure = useMemo(() => {
    const canvas = fontsReady ? createCanvasMeasurer() : null;
    const id = canvas ? `canvas:${JSON.stringify(project.typography.fonts)}:${facesLoaded}` : "heuristic";
    setLayoutMeasurer(id, canvas ?? heuristicMeasurer);
    return id;
  }, [fontsReady, project.typography.fonts, facesLoaded]);
  // Re-resolve when the layout measurer changes (solve keys include it).
  const { doc, error } = useMemo(() => (void layoutMeasure, tryResolve(project)), [project, layoutMeasure]);
  const usage = useMemo(() => (doc ? computeUsage(doc) : null), [doc]);

  // Live check of the visible page(s) with real font metrics once fonts load.
  const check = useMemo(() => {
    if (!doc || !doc.recipe.pages.length) return null;
    const measure = (fontsReady && createCanvasMeasurer()) || heuristicMeasurer;
    const i = Math.min(index, doc.recipe.pages.length - 1);
    const pages = visibleIndices(doc, i, false);
    const group = doc.recipe.pages[i].spreadPart !== undefined ? visibleIndices(doc, i, true) : pages;
    const issues = [...validateProductLevel(doc), ...group.flatMap((k) => validatePage(doc, k, measure))];
    // Issues that belong to another page of the book (e.g. a page style that doesn't fit this size) are listed
    // apart and never counted against the page in view.
    // A page style that doesn't fit this size belongs to the pages using it (it may have no pages at all yet).
    const shown = new Set(group.map((k) => doc.recipe.pages[k].pageNumber));
    const styles = new Set(group.map((k) => `layout:${doc.recipe.pages[k].layoutId}`));
    const isHere = (x: (typeof issues)[number]) => (x.componentId?.startsWith("layout:") ? styles.has(x.componentId) : x.page === null || shown.has(x.page));
    return { ...finalizeReport(issues.filter(isHere), group.length), elsewhere: issues.filter((x) => !isHere(x)) };
  }, [doc, index, fontsReady, facesLoaded]);
  const elsewhereErrors = check?.elsewhere.filter((x) => x.severity === "error").length ?? 0;
  const issueIds = useMemo(() => new Set((check?.issues ?? []).map((i) => i.componentId ?? "").filter(Boolean)), [check]);

  const current = doc && doc.recipe.pages.length ? Math.min(index, doc.recipe.pages.length - 1) : 0;
  // How the decoration was composed on the page being viewed (shown in the Decoration panel).
  const decor = useMemo(() => {
    if (!doc || !doc.recipe.pages.length) return null;
    const plan = planDecoration(contentGeometryFor(doc, doc.recipe.pages[current], current), doc.decorative, doc.colors, compositionFor(doc, current));
    return { reports: plan?.reports ?? [], colors: doc.colors, pageNumber: doc.recipe.pages[current].pageNumber };
  }, [doc, current]);
  const nav: EditorNav = {
    currentLayoutId: doc?.recipe.pages[current]?.layoutId ?? "",
    goToLayout: (id) => doc && setIndex(Math.max(0, doc.recipe.pages.findIndex((p) => p.layoutId === id && !p.filler))),
    goToItem: (id) => doc && setIndex(Math.max(0, doc.recipe.pages.findIndex((p) => p.recipeItemId === id && !p.filler))),
    goToSide: (side) => doc && setIndex(Math.max(0, doc.recipe.pages.findIndex((p) => p.side === side && !p.filler))),
    goToMonth: (key) => doc && setIndex(Math.max(0, doc.recipe.pages.findIndex((p) => p.period.kind === "month" && p.period.key === key))),
    layoutLabel: (id) => getLayout(id).label,
  };
  /**
   * Browse pages ↑ ↓: move the page's step (or recipe item) one place among its neighbours. A repeating page moves
   * everywhere it repeats; the preview follows the moved page.
   */
  const followMoved = useRef<{ item: string; period: string } | null>(null);
  const movePage = (i: number, dir: -1 | 1) => {
    const page = doc?.recipe.pages[i];
    if (!page) return;
    followMoved.current = { item: page.recipeItemId, period: JSON.stringify(page.period) };
    update((p) => {
      if (p.recipe.structure) return { ...p, recipe: { ...p.recipe, structure: moveNode(p.recipe.structure, page.recipeItemId, dir) } };
      const items = [...p.recipe.items];
      const a = items.findIndex((x) => x.id === page.recipeItemId), b = a + dir;
      if (a < 0 || b < 0 || b >= items.length) return p;
      [items[a], items[b]] = [items[b], items[a]];
      return { ...p, recipe: { ...p.recipe, items } };
    });
  };
  useEffect(() => {
    const f = followMoved.current;
    if (!f || !doc) return;
    followMoved.current = null;
    const j = doc.recipe.pages.findIndex((p) => p.recipeItemId === f.item && JSON.stringify(p.period) === f.period);
    if (j >= 0) setIndex(j);
  }, [doc]);
  const goToPage = (n: number) => doc && setIndex(Math.max(0, doc.recipe.pages.findIndex((p) => p.pageNumber === n)));
  // A Custom Page is built from sections: it opens straight on "Add to page".
  // Duplicate page: a new independent copy right after this one; the editor then shows the copy.
  const [pendingPage, setPendingPage] = useState<string | null>(null);
  const duplicateCurrent = () => {
    const id = doc?.recipe.pages[current]?.recipeItemId;
    if (!id) return;
    const res = duplicatePage(project.recipe.structure ?? structureFromItems(project.recipe), id);
    if (!res) return;
    update((p) => ({ ...p, recipe: { ...p.recipe, structure: res.nodes } }));
    setPendingPage(res.id);
  };
  useEffect(() => {
    if (!pendingPage || !doc) return;
    const i = doc.recipe.pages.findIndex((p) => p.recipeItemId === pendingPage && !p.filler);
    if (i >= 0) {
      setIndex(i);
      setPendingPage(null);
    }
  }, [doc, pendingPage]);
  // A product made from its own content opens on that content while it has none yet (add the days first).
  const awaitingContent = !!project.data?.collections.length && project.data.collections.every((c) => !c.records.length) && !!project.recipe.structure?.some((n) => n.kind === "group" && n.entries);
  const startArea: AreaId | undefined = project.productType === "custom" ? "add" : awaitingContent ? "data" : undefined;
  const [view, goTabRaw, setArea] = useEditorView(project.id, startArea, project.createdAt === project.updatedAt);
  const tab = TABS.find((t) => t.id === view.tab)!;
  const area: AreaId | null = view.area;
  // On a phone the settings sit under the preview: a tab tapped in the bottom bar brings them into view.
  const goTab = (t: TabId) => {
    goTabRaw(t);
    if (typeof window !== "undefined" && window.matchMedia?.("(max-width: 900px)").matches) panelRef.current?.scrollIntoView({ block: "start" });
  };
  const look = activeLook(project);
  const coverIndex = doc ? doc.recipe.pages.findIndex((p) => !p.filler && (p.module?.type === "cover-page" || p.module?.type === "back-cover")) : -1;
  /** Design → Cover, with the cover in the preview. */
  const editCover = () => {
    if (coverIndex >= 0 && !(doc && ["cover-page", "back-cover"].includes(doc.recipe.pages[current]?.module?.type ?? ""))) setIndex(coverIndex);
    setArea("artwork");
  };
  const currentItemId = doc?.recipe.pages[current]?.recipeItemId;
  const summaries: Partial<Record<AreaId, string>> = doc
    ? {
        pages: `${doc.recipe.pageCount} page${doc.recipe.pageCount === 1 ? "" : "s"}${doc.calendar ? (doc.calendar.settings.undated ? " · Undated" : ` · ${doc.calendar.settings.startDate.slice(0, 4)}`) : ""}`,
        data: dataSummary(project.data),
        // A product can have no pages yet (a devotional list with no entries, an empty page list).
        layout: doc.recipe.pages[current] ? `This page: ${pageInfo(doc, current).typeLabel}` : "No pages yet",
        style: look ? `Showing the saved look “${look.name}”` : findPalette(project.colors.paletteId)?.label ?? "One palette for the whole product",
        interior: "Fonts, background, decorations and lettering",
        artwork: coverIndex >= 0 ? "Cover design and wording" : "No cover page yet",
        assets: project.artwork?.placements.length ? `${project.artwork.placements.length} use${project.artwork.placements.length === 1 ? "" : "s"} of your artwork` : "Upload your own artwork",
        setup: `${SIZE_PRESETS.find((z) => z.id === project.dimensions.sizePresetId)?.label ?? "Custom size"} · ${BINDING_PROFILES[project.production.bindingType]?.label ?? project.production.bindingType}`,
        print: check ? (check.errorCount ? `${check.errorCount} to fix on this page before printing` : check.warningCount ? `${check.warningCount} to check on this page` : "No problems found on this page") : undefined,
      }
    : {};

  return (
    <>
      <header className="topbar">
        <button className="btn" onClick={onBack}>{backLabel}</button>
        <input className="name-input" value={project.name} aria-label="Project name" onChange={(e) => update((p) => ({ ...p, name: e.target.value }))} />
        {(() => {
          const s = describeSave({ local: saveStatus, cloud: cloudStatus, localAt, cloudAt });
          const cls = `save-status save-status--${s.tone}${saveStatus === "error" ? " save-status--error" : ""}`;
          // Without an online status (an older caller), the label it passes is still shown.
          const text = cloudStatus === undefined && cloudLabel && saveStatus === "saved" ? `${s.text} · ${cloudLabel}` : s.text;
          return s.canRetry && onRetrySave ? (
            <button type="button" className={`${cls} save-status--button`} role="status" title={s.detail} onClick={onRetrySave} data-testid="save-status">
              {text} <span className="save-status__retry">Try again</span>
            </button>
          ) : (
            <span className={cls} role="status" title={s.detail} data-testid="save-status">{text}</span>
          );
        })()}
        <span className="history-buttons" role="group" aria-label="Undo and redo">
          <button type="button" className="btn btn--ghost" onClick={undo} disabled={!past.current.length} aria-label="Undo" title="Undo (Ctrl/⌘ Z)">↶ Undo</button>
          <button type="button" className="btn btn--ghost" onClick={redo} disabled={!future.current.length} aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)">↷ Redo</button>
        </span>
        <span className="spacer" />
        {check && (
          <button
            type="button"
            className={`badge badge--button ${check.errorCount ? "badge--error" : check.warningCount || elsewhereErrors ? "badge--warning" : "badge--ok"}`}
            title={PAGE_CHECK_HELP}
            onClick={() => setArea("print")}
          >
            {check.errorCount ? `${check.errorCount} to fix on this page` : check.warningCount ? `${check.warningCount} to check on this page` : PAGE_CHECK_OK}
            {elsewhereErrors ? ` · ${elsewhereErrors} elsewhere in the book` : ""}
          </button>
        )}
        <button type="button" className="btn" aria-pressed={previewOnly} onClick={() => setPreviewOnly((v) => !v)} data-testid="preview-toggle">
          {previewOnly ? "Edit" : "Preview"}
        </button>
        <button className="btn btn--primary" disabled={!doc} onClick={() => setExporting(true)}>
          Export
        </button>
      </header>

      <div className={`editor${previewOnly ? " editor--preview-only" : ""}`} style={{ "--ui-panel-w": `${panel.width}px` } as CSSProperties}>
        <aside className="panel" aria-label="Product controls" ref={panelRef}>
          <EditorTabs tab={tab.id} onTab={goTab} badges={check?.errorCount ? { check: `${check.errorCount} to fix` } : undefined} />
          <div id="editor-tabpanel" role="tabpanel" aria-labelledby={`editor-tab-${tab.id}`} className="editor-tabpanel" data-tab={tab.id}>
          {tab.id === "design" && <SavedLookBanner project={project} update={update} />}
          {area === null ? (
            <>
              <p className="hint editor-tabpanel__blurb">{tab.blurb}</p>
              <AreaList summaries={summaries} onOpen={setArea} only={tab.areas} />
            </>
          ) : (
            <AreaView id={area} onBack={tab.areas.length > 1 && (tab.id !== "check" || area !== "print") ? () => setArea(tab.id === "check" ? "print" : null) : undefined} backLabel={tab.id === "check" ? "Check and print" : `All ${tab.title} settings`}>
              {area === "pages" && doc && usage && (
                <>
                  <PlannerSetupPanel nav={nav} project={project} update={update} doc={doc} usage={usage} />
                  {doc.binding.sheetCountIsMetadata ? (
                    <PagesPanel nav={nav} project={project} update={update} doc={doc} usage={usage} />
                  ) : (
                    <>
                      <PagesBuilder project={project} update={update} doc={doc} onEdit={(id) => { nav.goToItem(id); setArea(isComposedStep(project, id) ? "add" : "layout"); }} />
                      <BookStructurePanel project={project} update={update} doc={doc} goToStep={nav.goToItem} />
                    </>
                  )}
                  <p className="hint">To move between the printed pages, use <strong>Browse pages</strong> above the preview.</p>
                </>
              )}
              {area === "data" && (
                <DataPanel
                  data={project.data}
                  onChange={(fn) => update((p) => ({ ...p, data: fn(p.data) }))}
                  book={{
                    structure: project.recipe.structure,
                    use: (structureId, collectionId) =>
                      update((p) => {
                        const c = p.data?.collections.find((x) => x.id === collectionId);
                        return c ? { ...p, recipe: { ...p.recipe, structure: withDevotionalStructure(p.recipe.structure, structureId, c) } } : p;
                      }),
                  }}
                />
              )}
              {area === "layout" && doc && usage && (
                <>
                  <ThisPageHeading doc={doc} current={current} onDuplicate={duplicateCurrent} />
                  {project.recipe.structure ? (
                    <ThisPagePanel project={project} update={update} doc={doc} current={current} parts={["basics", "cover"]} onCoverDesign={editCover} />
                  ) : (
                    currentItemId && <div className="card"><PagesPanel nav={nav} project={project} update={update} doc={doc} usage={usage} onlyItemId={currentItemId} bare /></div>
                  )}
                  {["journal-lined", "notes-page"].includes(doc.recipe.pages[current]?.layoutId ?? "") && <WritingTitlePanel nav={nav} project={project} update={update} usage={usage} />}
                  <LayoutPanel nav={nav} project={project} update={update} usage={usage} part="layout" />
                  <SpacingPanel nav={nav} project={project} update={update} usage={usage} />
                  <WordingPanel nav={nav} project={project} update={update} usage={usage} />
                </>
              )}
              {area === "writing" && doc && usage && (
                <>
                  <ThisPageHeading doc={doc} current={current} onDuplicate={duplicateCurrent} />
                  <PatternPanel nav={nav} project={project} update={update} usage={usage} />
                  <TablesPanel nav={nav} project={project} update={update} usage={usage} />
                  <LayoutPanel nav={nav} project={project} update={update} usage={usage} part="writing" />
                  {!usage.patterns.length && !usage.lineStyle && !usage.sectionsPerDay && !usage.writingRows && <p className="hint">This product has no writing-line settings.</p>}
                </>
              )}
              {area === "add" && doc && usage && (
                <>
                  <ThisPageHeading doc={doc} current={current} onDuplicate={duplicateCurrent} />
                  {project.recipe.structure && <ThisPagePanel project={project} update={update} doc={doc} current={current} parts={["sections"]} />}
                  <StationeryPanel project={project} update={update} usage={usage} doc={doc} />
                  <ListPagePanel project={project} update={update} usage={usage} />
                  <LayoutPanel nav={nav} project={project} update={update} usage={usage} part="add" />
                  <AddToPageHint doc={doc} current={current} usage={usage} />
                </>
              )}
              {area === "artwork" && doc && usage && (
                <>
                  <p className="hint">The cover's design and wording. Its colors come from the product's one palette (Design → Colors and looks) unless you choose “As designed”.</p>
                  <CoverDesignPanel project={project} update={update} doc={doc} current={current} onShow={setIndex} />
                </>
              )}
              {area === "assets" && doc && usage && (
                <ArtworkPanel
                  project={project}
                  update={update}
                  doc={doc}
                  current={current}
                  onGoTo={setIndex}
                  onEditCoverWording={() => {
                    if (coverIndex >= 0) setIndex(coverIndex);
                    setArea("artwork");
                  }}
                />
              )}
              {area === "interior" && doc && usage && (
                <>
                  <p className="hint">Everything for the inside pages in one place. Background, decorations, banners and shapes behind text follow the product's palette.</p>
                  <TypographyPanel nav={nav} project={project} update={update} usage={usage} />
                  <BackgroundPanel nav={nav} project={project} update={update} usage={usage} colors={doc.colors} />
                  <DecorationPanel nav={nav} project={project} update={update} usage={usage} decor={decor} />
                  {(onLettering || onFitArt) && (
                    <div className="card" data-testid="lettering-tools">
                      <h3>Lettering and art</h3>
                      <p className="hint">Make bubble lettering, or fit any art inside the page margins, then put it on a page of this product (as a copy).</p>
                      <div className="card-actions">
                        {onLettering && <button type="button" className="btn" onClick={onLettering}>Bubble Lettering</button>}
                        {onFitArt && <button type="button" className="btn" onClick={onFitArt}>Fit Art to Page</button>}
                      </div>
                    </div>
                  )}
                </>
              )}
              {area === "style" && doc && usage && (
                <>
                  <DesignPresetsPanel project={project} update={update} doc={doc} current={current} />
                  <ColorPanel nav={nav} project={project} update={update} usage={usage} />
                  <VariantsPanel nav={nav} project={project} update={update} usage={usage} />
                </>
              )}
              {area === "setup" && (
                <>
                  <ProductPanel project={project} update={update} />
                  <ProductionPanel project={project} update={update} doc={doc} nav={doc ? nav : null} />
                </>
              )}
              {area === "print" && (
                <>
                  <ScripturePermissions project={project} update={update} />
                  <div className="card-actions">
                    <button className="btn btn--primary" disabled={!doc} onClick={() => setExporting(true)}>Print / Save PDF…</button>
                  </div>
                  <LayoutAssistant project={project} update={update} />
                  <Section title={`Page check${check ? ` · ${check.errorCount} to fix · ${check.warningCount} to check` : ""}`} open scope="This page">
                    <p className="hint">{PAGE_CHECK_HELP}</p>
                    {check ? <IssueList issues={check.issues} onGoTo={goToPage} /> : <p className="hint">—</p>}
                    {check && check.elsewhere.length > 0 && (
                      <>
                        <div className="group-label">Other pages in this book</div>
                        <p className="hint">Not a problem with this page's design: another page style in the book doesn't fit this size.</p>
                        <IssueList issues={check.elsewhere} onGoTo={goToPage} />
                      </>
                    )}
                  </Section>
                </>
              )}
              {area === "advanced" && (
                <>
                  {doc && usage && <TextPlacementPanel nav={nav} project={project} update={update} usage={usage} />}
                  {doc && doc.recipe.pageCount > 1 && <BookOutlinePanel doc={doc} current={current} goTo={setIndex} />}
                  <Section title="Developer: page guides" scope="Preview only">
                    <p className="hint">Draws print guides over the preview for checking a layout. Never printed.</p>
                    <div className="row">
                      <button className="btn" onClick={() => setDebug(DEBUG_ALL)}>All on</button>
                      <button className="btn" onClick={() => setDebug(DEBUG_OFF)}>All off</button>
                    </div>
                    {(Object.keys(DEBUG_LABELS) as (keyof DebugFlags)[]).map((k) => (
                      <label key={k} className="check">
                        <input type="checkbox" checked={debug[k]} onChange={(e) => setDebug((d) => ({ ...d, [k]: e.target.checked }))} />
                        {DEBUG_LABELS[k]}
                      </label>
                    ))}
                  </Section>
                  {doc && doc.recipe.pages.length > 0 && (
                    <details className="section">
                      <summary>Developer: exact measurements</summary>
                      <GeometryInfo doc={doc} geometry={geometryFor(doc, doc.recipe.pages[current], current)} solved={solvePage(doc, current)} />
                    </details>
                  )}
                </>
              )}
            </AreaView>
          )}
          {tab.id === "check" && area === "print" && <AreaList summaries={summaries} onOpen={setArea} only={["advanced"]} />}
          </div>
        </aside>

        <PanelResizer width={panel.width} onChange={panel.set} onReset={panel.reset} />
        <main className="stage">
          {doc ? (
            <PagePreview doc={doc} index={current} onIndex={setIndex} debug={debug} issueIds={issueIds} onMove={movePage} />
          ) : (
            <div className="page-shell">
              <div className="issue issue--error">Cannot build this product: {error}</div>
            </div>
          )}
        </main>
      </div>

      {exporting && doc && (
        <ExportDialog
          doc={doc}
          usage={usage!}
          currentIndex={current}
          onRetryFonts={() => setFontRetry(n => n + 1)}
          fontsReady={fontsReady}
          onClose={() => setExporting(false)}
          onGoTo={goToPage}
          onSettings={(exportSettings) => update((p) => ({ ...p, exportSettings }))}
        />
      )}
    </>
  );
}
