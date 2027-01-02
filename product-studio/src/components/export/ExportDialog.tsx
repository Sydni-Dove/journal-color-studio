import { saveAgentBundle } from "./agentBundle";
import { logExport } from "../../persistence/homeLists";
import { plainIssue, SEVERITY_LABEL } from "../help/plainIssues";
import { TechnicalDetails } from "../help/visuals";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ResolvedDocument } from "../../engines/document/resolve";
import { planPrint, twoPerSheetSizes } from "../../engines/print/printPlan";
import { artworkFor, compositionFor, contentGeometryFor, solvePage } from "../../engines/document/resolve";
import { ensureArtworkLoaded } from "../../engines/artwork/store";
import { coverSurfaceColors, coverSurfaceTheme } from "../../design-library/coverSurfaces";
import { rasterRequests } from "../../themes/decorationPlan";
import { prepareRasters } from "../../themes/recolor";
import { createCanvasMeasurer, getLayoutMeasurer, heuristicMeasurer } from "../../engines/typography/textMeasure";
import { browserFontStatus, exportReadiness, fontsNotLoaded, fontsUsed } from "../../engines/print/readiness";
import { findFont, googleFontsHref, localFontFaces } from "../../presets/typography/typography";
import { ExportStepError, exportLimits, seconds, withRetry, withTimeout } from "../../engines/print/guard";
import { buildDirectPdf, collectStyles, fetchFontCss } from "../../engines/print/directPdf";
import { validateProject } from "../../engines/validation/validate";
import type { ExportSettings } from "../../types/project";
import type { ProjectUsage } from "../../engines/document/usage";
import type { ValidationIssue } from "../../types/validation";
import { Check, LabeledNumeric, Segmented } from "../editor/ui";
import { PrintDocument } from "./PrintDocument";

/** Identical issues on many pages are listed once, with the pages they occur on. */
function groupIssues(issues: ValidationIssue[]): { issue: ValidationIssue; pages: number[]; details: string[] }[] {
  // One row per problem as the maker reads it: two rules that say the same thing in plain words
  // (a printer's and a binding's page minimum) are one row, with both technical messages kept.
  const byKey = new Map<string, { issue: ValidationIssue; pages: number[]; details: string[] }>();
  for (const i of issues) {
    const plain = plainIssue(i);
    const key = `${i.severity}|${i.rule}|${i.componentId ?? ""}|${plain.title}|${plain.advice ?? ""}`;
    const g = byKey.get(key);
    if (g) {
      if (i.page !== null && !g.pages.includes(i.page)) g.pages.push(i.page);
      if (!g.details.includes(i.message)) g.details.push(i.message);
    } else byKey.set(key, { issue: i, pages: i.page !== null ? [i.page] : [], details: [i.message] });
  }
  return [...byKey.values()];
}

export function IssueList({ issues, onGoTo }: { issues: ValidationIssue[]; onGoTo?: (page: number) => void }) {
  if (!issues.length) return <p className="hint">Everything checks out.</p>;
  return (
    <ul className="issues">
      {groupIssues(issues).map(({ issue: i, pages, details }, k) => {
        const plain = plainIssue(i);
        return (
          <li key={k} className={`issue issue--${i.severity}`} data-rule={i.rule}>
            <div className="issue-meta">
              {SEVERITY_LABEL[i.severity]}
              {pages.length > 0 && (
                <>
                  {" · "}
                  {onGoTo ? (
                    <button className="btn btn--ghost" style={{ minHeight: 44, padding: "0 10px" }} onClick={() => onGoTo(pages[0])}>
                      page {pages[0]}
                    </button>
                  ) : (
                    `page ${pages[0]}`
                  )}
                  {pages.length > 1 ? ` and ${pages.length - 1} more page${pages.length > 2 ? "s" : ""}` : ""}
                </>
              )}
            </div>
            <div className="issue-title">{plain.title}</div>
            {plain.advice && <div className="issue-advice">{plain.advice}</div>}
            <TechnicalDetails label="Show details">
              {details.map((d) => <div key={d}>{d}</div>)}
              {i.measurement && (
                <div>
                  measured {+i.measurement.actual.toFixed(4)} vs limit {+i.measurement.limit.toFixed(4)} {i.measurement.unit}
                </div>
              )}
              <div>
                <code>{i.rule}</code>
                {i.componentId ? <> · <code>{i.componentId}</code></> : null}
              </div>
            </TechnicalDetails>
          </li>
        );
      })}
    </ul>
  );
}

type Props = {
  doc: ResolvedDocument;
  usage: ProjectUsage;
  currentIndex: number;
  fontsReady: boolean;
  onRetryFonts: () => void;
  onClose: () => void;
  onGoTo: (page: number) => void;
  onSettings: (s: ExportSettings) => void;
};

/**
 * Resolves when every piece of artwork in the print tree is ready to paint: no raster still being recolored,
 * and every image decoded. Never waits forever: after `timeoutMs` it resolves with what is still unfinished
 * (recolors still running, images that did not decode), so the caller can stop with a clear message instead
 * of printing a page with a hole in it.
 */
export async function artReady(root: HTMLElement | null, timeoutMs = 30_000): Promise<{ pendingRasters: number; undecoded: number }> {
  if (!root) return { pendingRasters: 0, undecoded: 0 };
  const until = Date.now() + timeoutMs;
  const frame = () => new Promise((r) => setTimeout(r, 50));
  while (root.querySelector('[data-decor="raster-pending"]') && Date.now() < until) await frame();
  const pendingRasters = root.querySelectorAll('[data-decor="raster-pending"]').length;
  const hrefs = [...new Set([...root.querySelectorAll("image")].map((i) => i.getAttribute("href") ?? "").filter(Boolean))];
  const decode = (h: string) => { const img = new Image(); img.src = h; return img.decode().then(() => true, () => false); };
  let left = hrefs;
  // Each image gets a second try: a decode can fail once while the device is short of memory.
  for (let attempt = 0; attempt < 2 && left.length && Date.now() < until; attempt++) {
    const results = await Promise.race([
      Promise.all(left.map(decode)),
      new Promise<boolean[]>((r) => setTimeout(() => r(left.map(() => false)), Math.max(0, until - Date.now()))),
    ]);
    left = left.filter((_, k) => !results[k]);
  }
  return { pendingRasters, undecoded: left.length };
}

const safeFileName = (name: string) => (name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "Product") + ".pdf";

export function ExportDialog({ doc, usage, currentIndex, fontsReady, onRetryFonts, onClose, onGoTo, onSettings }: Props) {
  const settings = doc.project.exportSettings;
  const [printing, setPrinting] = useState(false);
  const [preparing, setPreparing] = useState(false);
  // The print pages are laid out and their artwork decoded. From here the button reads "Print now": phones (iPhone
  // Safari) can block a print window that a tap did not open directly and may never report that printing finished,
  // which used to leave the button on "Preparing…" with nothing happening.
  const [printReady, setPrintReady] = useState(false);
  // Artwork prepared so far, shown on the button so a long preparation visibly moves.
  const [prepCount, setPrepCount] = useState<{ done: number; total: number } | null>(null);
  const [prepError, setPrepError] = useState<string | null>(null);
  // "pdf": the same prepared pages, saved as a PDF right here instead of through the print window.
  const [mode, setMode] = useState<"print" | "pdf">("print");
  const [pdfQuality, setPdfQuality] = useState<"standard" | "print-shop">("standard");
  const [pdfCount, setPdfCount] = useState<{ done: number; total: number } | null>(null);
  const [pdfReady, setPdfReady] = useState<{ url: string; name: string; bytes: number } | null>(null);
  useEffect(() => () => { if (pdfReady) URL.revokeObjectURL(pdfReady.url); }, [pdfReady]);

  // Recolored decoration must be fully rendered before the print tree mounts —
  // print never captures a placeholder.
  const startPrint = async (how: "print" | "pdf" = "print") => {
    setMode(how);
    setPreparing(true);
    setPrepError(null);
    setPrepCount(null);
    setPdfReady(null);
    const limits = exportLimits();
    try {
      const pages = [...new Set(plan.sequence)].map((i) => ({ g: contentGeometryFor(doc, doc.recipe.pages[i], i), comp: compositionFor(doc, i) }));
      // Covers with their own design-library surface: prepared in that surface's colors, for those pages only.
      const surfaces = [...new Set(plan.sequence)].flatMap((i) => {
        const surface = solvePage(doc, i).surface;
        if (!surface) return [];
        const page = { g: contentGeometryFor(doc, doc.recipe.pages[i], i), comp: { ...compositionFor(doc, i), ownArtwork: false } };
        return rasterRequests([page], coverSurfaceTheme(surface.assetId), coverSurfaceColors(surface.assetId, surface.ownColors, doc.colors));
      });
      await prepareRasters([...rasterRequests(pages, doc.background, doc.colors), ...rasterRequests(pages, doc.decorative, doc.colors), ...surfaces], (done, total) => setPrepCount(total > 1 ? { done, total } : null));
      // Uploaded artwork on the printed pages must be on this device and loaded.
      const artIds = [...new Set([...new Set(plan.sequence)].flatMap((i) => artworkFor(doc, i).map((a) => a.assetId)))];
      const missing = await withRetry(() =>
        withTimeout(ensureArtworkLoaded(artIds), limits.uploadsMs, () => new ExportStepError("uploads", `Your uploaded artwork took longer than ${seconds(limits.uploadsMs)} to load from this device.`)),
      );
      if (missing.length) {
        const names = missing.map((id) => doc.project.artwork?.assets.find((a) => a.id === id)?.name ?? "artwork");
        setPrepError(`Artwork isn't on this device: ${names.join(", ")}. Add it again under Design → Cover and artwork, then print.`);
        return;
      }
      setPrinting(true);
    } catch (e) {
      setPrepError(e instanceof ExportStepError ? `Not exported: ${e.message} Try again — if it keeps happening, choose a simpler decoration for now.` : `Decoration could not be prepared: ${(e as Error).message}`);
    } finally {
      setPreparing(false);
      setPrepCount(null);
    }
  };
  const plan = useMemo(() => planPrint(doc, settings, currentIndex), [doc, settings, currentIndex]);
  const pageIndices = useMemo(() => [...new Set(plan.sequence)], [plan]);

  const report = useMemo(() => {
    const measure = (fontsReady && createCanvasMeasurer()) || heuristicMeasurer;
    return validateProject(doc.project, measure, { pageIndices });
  }, [doc.project, pageIndices, fontsReady]);

  // Final pagination only: real fonts loaded and the pages laid out with them (engines/print/readiness.ts).
  // The studio fonts the exported pages draw text in (a font chosen but used on no printed page doesn't block).
  const families = useMemo(() => fontsUsed(doc, pageIndices), [doc, pageIndices]);
  const readinessNow = () =>
    exportReadiness({
      fontsReady, browserFonts: browserFontStatus(), docMeasurerId: doc.measurerId, currentMeasurerId: getLayoutMeasurer().id, resolveNotes: doc.resolveNotes,
      failedFonts: fontsReady ? fontsNotLoaded(families, (f) => findFont(f).family === f) : [],
    });
  const readiness = readinessNow();
  // The latest check, for the moment just before printing (fonts can finish loading while artwork is prepared).
  const latestReadiness = useRef(readinessNow);
  latestReadiness.current = readinessNow;
  const blocked = !report.exportAllowed || plan.errors.length > 0 || !readiness.ready;

  useEffect(() => {
    if (!printing) return;
    let cancelled = false;
    const after = () => { setPrinting(false); setPrintReady(false); };
    if (mode === "print") window.addEventListener("afterprint", after);
    const limits = exportLimits();
    const fail = (message: string) => {
      if (cancelled) return;
      setPrinting(false);
      setPrintReady(false);
      setPdfCount(null);
      setPrepError(message);
    };
    // Wait for fonts (never forever: the readiness check below decides whether they're good enough), the artwork
    // (every recolored image decoded — a large painted cover can take a moment), then two frames so the print
    // tree is laid out and painted.
    withTimeout(document.fonts.ready, limits.fontsMs, () => new Error("fonts")).catch(() => undefined)
      .then(() => artReady(document.getElementById("print-root"), limits.pagesMs))
      .then((art) => new Promise<typeof art>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(art)))))
      .then(async (art) => {
        if (cancelled) return;
        if (art.pendingRasters || art.undecoded) {
          fail(`Not exported: ${art.pendingRasters + art.undecoded} piece(s) of artwork didn’t finish drawing within ${seconds(limits.pagesMs)}. Try again — nothing was printed with a missing picture.`);
          return;
        }
        // Checked again now: a font that finished meanwhile means new pagination, not this print tree.
        const r = latestReadiness.current();
        if (!r.ready) {
          fail(`Not printed: ${r.reason}`);
          return;
        }
        if (mode === "print") {
          setPrintReady(true);
          window.print();
          logExport({ projectId: doc.project.id, name: doc.project.name, what: "Printed" });
          return;
        }
        // Save as PDF right here: no print window.
        const googleHref = families.some((f) => !findFont(f).localUrl) ? googleFontsHref(families) : null;
        const fontCss = [
          ...(googleHref ? [await fetchFontCss(googleHref)] : []),
          { css: localFontFaces(families), base: location.href },
        ];
        const styles = await collectStyles(fontCss);
        const blob = await buildDirectPdf(document.getElementById("print-root")!, styles, {
          dpi: pdfQuality === "print-shop" ? 300 : 150,
          onProgress: (done, total) => !cancelled && setPdfCount({ done, total }),
          isCancelled: () => cancelled,
        });
        if (cancelled) return;
        const file = { url: URL.createObjectURL(blob), name: safeFileName(doc.project.name), bytes: blob.size };
        setPdfReady(file);
        logExport({ projectId: doc.project.id, name: doc.project.name, what: pdfQuality === "print-shop" ? "Print-ready PDF" : "Smaller PDF" });
        setPdfCount(null);
        setPrinting(false);
        // Start the download (a desktop or automated browser saves it at once). Where a phone wants a tap,
        // the "Save PDF" button below does it directly.
        const a = document.createElement("a");
        a.href = file.url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch((e) => fail(e instanceof ExportStepError ? `Not exported: ${e.message}` : `Not exported: ${(e as Error).message || "something went wrong while preparing the pages"}. Try again.`));
    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", after);
    };
  }, [printing, mode]);

  // Some mobile browsers silently ignore print and never fire afterprint.
  // Keep the mounted print tree and restart the readiness checks for PDF.
  const download = () => {
    if (printing && printReady) {
      setPrintReady(false);
      setPrepError(null);
      setMode("pdf");
    } else {
      void startPrint("pdf");
    }
  };
  const isPad = doc.binding.sheetCountIsMetadata;
  const two = plan.perSheet === 2;
  const home = two || (!!settings.paper && settings.paper !== "page");
  const paperLabel = settings.paper === "a4" ? "A4" : "Letter";
  const sizes = useMemo(() => (two ? twoPerSheetSizes(doc.project.productType, settings.paper === "a4" ? "a4" : "letter") : []), [two, doc.project.productType, settings.paper]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Export">
      <div className="modal">
        <h2>Print / Save PDF</h2>
        <Segmented
          label="What to export"
          value={settings.scope}
          options={[
            { value: "full", label: "Whole product" },
            ...(usage.mixedPageOrientation
              ? [
                  { value: "landscape-pages" as const, label: "Landscape pages" },
                  { value: "portrait-pages" as const, label: "Portrait pages" },
                ]
              : []),
            { value: "current-page", label: "Current page" },
            { value: "page-range", label: "Page range" },
          ]}
          onChange={(scope) => onSettings({ ...settings, scope })}
        />
        {settings.scope === "page-range" && (
          <div className="row">
            <LabeledNumeric
                label="From"
                rules={{ min: 1, max: settings.pageRange?.to ?? doc.recipe.pageCount, integer: true }}
                step={1}
                value={settings.pageRange?.from ?? 1}
                onCommit={(from) => from !== null && onSettings({ ...settings, pageRange: { from, to: settings.pageRange?.to ?? doc.recipe.pageCount } })}
              />
            <LabeledNumeric
                label="To"
                rules={{ min: settings.pageRange?.from ?? 1, max: doc.recipe.pageCount, integer: true }}
                step={1}
                value={settings.pageRange?.to ?? doc.recipe.pageCount}
                onCommit={(to) => to !== null && onSettings({ ...settings, pageRange: { from: settings.pageRange?.from ?? 1, to } })}
              />
          </div>
        )}
        {isPad && (
          <Check
            label={`Print every sheet of the pad (${doc.recipe.pages[0]?.physicalSheets ?? ""} copies of the design) — for printing at home. Off: one design page for a pad printer.`}
            checked={settings.repeatSheets}
            onChange={(repeatSheets) => onSettings({ ...settings, repeatSheets })}
          />
        )}
        <Segmented
          label="Designs per sheet"
          value={String(settings.perSheet ?? 1)}
          options={[
            { value: "1", label: "Single design per sheet" },
            { value: "2", label: "Two designs per sheet — actual size" },
          ]}
          onChange={(v) =>
            onSettings(v === "2"
              ? { ...settings, perSheet: 2, paper: settings.paper && settings.paper !== "page" ? settings.paper : "letter" }
              : { ...settings, perSheet: undefined })
          }
        />
        <Segmented
          label="Paper"
          value={settings.paper ?? "page"}
          options={[
            ...(two ? [] : [{ value: "page" as const, label: "Page size (PDF, print shop)" }]),
            { value: "letter", label: "Letter (home printer)" },
            { value: "a4", label: "A4 (home printer)" },
          ]}
          onChange={(paper) => onSettings({ ...settings, paper: paper === "page" ? undefined : paper })}
        />
        {home && (
          <>
            <Check
              label="Show trim marks"
              checked={settings.showTrimMarks === true}
              onChange={(showTrimMarks) => onSettings({ ...settings, showTrimMarks })}
            />
            <p className="hint" data-testid="export-orientation">
              Orientation is automatic: {paperLabel} {plan.orientation}
              {two ? ", with the two designs " + (plan.orientation === "landscape" ? "side by side" : "one above the other") : ""}.
            </p>
          </>
        )}
        <p className="hint" data-testid="export-sheets">
          <strong>
            {two
              ? `${plan.sequence.length} ${isPad ? "notepad sheets" : "designs"} = ${plan.sheets.length} printed ${paperLabel} sheet${plan.sheets.length === 1 ? "" : "s"}`
              : `${plan.sheets.length} printed ${home ? `${paperLabel} ` : ""}sheet${plan.sheets.length === 1 ? "" : "s"}`}
          </strong>
          {two && isPad && !settings.repeatSheets ? " (the pad's design twice on one sheet; turn on “Print every sheet of the pad” to print the whole pad)" : ""}
        </p>
        <p className="hint" data-testid="export-output">
          Output: {two ? `${plan.sheets.length} sheet(s), each with two ` : `${plan.sequence.length} page(s), `}{plan.mediaWidthIn}" × {plan.mediaHeightIn}"{two ? " designs at actual size" : ""}
          {doc.project.production.includeBleed ? " (page size plus the area past the cut edge)" : " (page size)"}
          {home && !two ? `, centred on ${paperLabel} paper with nothing else on the sheet` : ""}.{" "}
          {home
            ? `In the print dialog keep scale at 100% (“Default” or “Actual size”) and turn on background graphics.${settings.showTrimMarks ? ` Cut along the marks for ${two ? "two finished pages" : "a page whose art runs to every edge"}${doc.project.production.includeBleed ? "" : " — turn on “Extend background past the cut edge” (Pages → Size, binding and printer) so no white shows where you cut"}.` : " Trim marks are off; turn them on above when you plan to cut the sheet down to the finished page size."}`
            : "In the print dialog choose “Save as PDF”, margins “None”, scale 100%, and turn on background graphics. A home printer has no paper this size — choose Letter or A4 above to print at home."}
        </p>
        {two && (
          <p className="hint" data-testid="two-per-sheet-sizes">
            Sizes that print two per {paperLabel} sheet, clear of a home printer’s edge:{" "}
            {sizes.filter((x) => x.clear).map((x) => x.label).join(", ") || "none"}.
            {sizes.some((x) => !x.clear) ? ` Edge to edge (a borderless printer or a print shop): ${sizes.filter((x) => !x.clear).map((x) => x.label).join(", ")}.` : ""} Change the size under Product setup.
          </p>
        )}
        {plan.notes.map((n) => (
          <p key={n} className="hint" data-testid="export-note">{n}</p>
        ))}
        <div className="row">
          <span className={`badge ${report.errorCount ? "badge--error" : "badge--ok"}`}>{report.errorCount} to fix</span>
          <span className={`badge ${report.warningCount ? "badge--warning" : ""}`}>{report.warningCount} to check</span>
          <span className="hint">{report.checkedPages} page(s) checked · {readiness.ready ? "checked with your fonts" : "not ready to export yet"}</span>
        </div>
        {plan.errors.map((e) => (
          <div key={e} className="issue issue--error">{e}</div>
        ))}
        <IssueList
          issues={report.issues}
          onGoTo={(p) => {
            onGoTo(p);
            onClose();
          }}
        />
        <details><summary>Private agent export preview</summary>
          <p>Save this project and its uploaded artwork as a private file for the export server. Nothing is uploaded automatically.</p>
          <button className="btn" type="button" onClick={() => void saveAgentBundle(doc.project).catch(e => setPrepError(String(e)))}>Save private project file</button>
        </details>
        {pdfReady && (
          <p className="hint" data-pdf-ready>
            Your PDF is ready ({(pdfReady.bytes / 1_048_576).toFixed(1)} MB). If it didn’t download, tap Save PDF. On iPhone, open it and use the share button to save it to Files.
          </p>
        )}
        {!readiness.ready && <p className="hint" data-export-readiness="waiting">{readiness.reason}</p>}
        {!report.exportAllowed && <p className="hint">Fix the items marked “Needs fixing before export” to export. Nothing is exported with a known problem.</p>}
        <Segmented
          label="Download PDF quality"
          value={pdfQuality}
          options={[
            { value: "standard", label: "Standard (150 dpi, smaller file)" },
            { value: "print-shop", label: "Print shop (300 dpi)" },
          ]}
          onChange={setPdfQuality}
        />
        <p className="hint">
          Download PDF saves the file straight from this page, without the print window — use it on a phone, or when the print window doesn’t open. Its text is part of the page picture; Print / Save PDF keeps text sharp at any zoom.
        </p>
        {prepError && <div role="alert" className="issue issue--error">{prepError}</div>}
        {blocked && <p role="status" className="issue issue--error">
          Export unavailable. {plan.errors[0] || (!readiness.ready ? readiness.reason : "Review the items marked “Needs fixing before export” above.")}
        </p>}
        {!readiness.ready && !printing && !preparing && ( !fontsReady || browserFontStatus() === "loading" || fontsNotLoaded(families, (f) => findFont(f).family === f).length > 0) && (
          <button className="btn" type="button" onClick={onRetryFonts}>Retry loading fonts</button>
        )}
        {printing && printReady && <p role="status" className="hint" data-print-ready>
          Your pages are ready. If no print window opened, tap Print now or choose Download PDF to save without printing.
        </p>}
        <div className="row" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button className="btn" onClick={onClose}>Close</button>
          {pdfReady ? (
            <a className="btn" data-save-pdf href={pdfReady.url} download={pdfReady.name}>Save PDF</a>
          ) : (
            <button className="btn" data-download-pdf disabled={blocked || (printing && !printReady) || preparing} onClick={download}>
              {mode !== "pdf" || !(printing || preparing)
                ? "Download PDF"
                : pdfCount
                  ? `Making PDF page ${pdfCount.done} of ${pdfCount.total}…`
                  : preparing && prepCount
                    ? `Preparing artwork ${prepCount.done} of ${prepCount.total}…`
                    : preparing ? "Preparing…" : "Making PDF…"}
            </button>
          )}
          {printing && printReady ? (
            // A direct tap opens the print window on any device (the pages are already prepared).
            <button className="btn btn--primary" data-print-now onClick={() => { try { window.print(); } catch { setPrepError("Printing is unavailable in this browser. Choose Download PDF."); } }}>Print now</button>
          ) : (
            <button className="btn btn--primary" disabled={blocked || printing || preparing} onClick={() => startPrint("print")}>
              {mode !== "print" || !(printing || preparing) ? "Print / Save PDF" : preparing && prepCount ? `Preparing artwork ${prepCount.done} of ${prepCount.total}…` : "Preparing…"}
            </button>
          )}
        </div>
      </div>
      {printing && <PrintDocument doc={doc} plan={plan} />}
    </div>
  );
}
