/**
 * THE FEELER JOURNAL studio: choose the interior size, the cover size and how many guided entries the
 * journal holds; look through every page as spreads; print the interior and the cover to PDF.
 * The words and images come from Sydni's pack file, kept on this device (presets/feelerJournal/pack.ts).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  DEFAULT_FEELER_SETTINGS, FEELER_DEFAULTS_VERSION, FEELER_ENTRY_OPTIONS, FEELER_SIZES, feelerPages, pageGeometry,
  type FeelerColors, type FeelerPage, type FeelerSettings, type FeelerSizeId,
} from "../../presets/feelerJournal/plan";
import { forgetPack, loadSavedPack, parsePack, savePack, type FeelerPack } from "../../presets/feelerJournal/pack";
import { CoverPage, FeelerPageView } from "./FeelerPages";
import { FeelerPackContext } from "./FeelerPackContext";
import "./feeler.css";

const KEY = "dove-product-studio:v1:feeler-journal-settings";
const SIZE_IDS = Object.keys(FEELER_SIZES) as FeelerSizeId[];

function loadSettings(): FeelerSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as (Partial<FeelerSettings> & { defaults?: number }) | null;
    if (!s) return DEFAULT_FEELER_SETTINGS;
    // Settings saved before Plum and orange became the opening version start on it once; later choices are kept.
    if (s.defaults !== FEELER_DEFAULTS_VERSION) { s.colors = DEFAULT_FEELER_SETTINGS.colors; s.corners = DEFAULT_FEELER_SETTINGS.corners; }
    return {
      interior: SIZE_IDS.includes(s.interior as FeelerSizeId) ? (s.interior as FeelerSizeId) : DEFAULT_FEELER_SETTINGS.interior,
      cover: SIZE_IDS.includes(s.cover as FeelerSizeId) ? (s.cover as FeelerSizeId) : DEFAULT_FEELER_SETTINGS.cover,
      entries: (FEELER_ENTRY_OPTIONS as readonly number[]).includes(Number(s.entries)) ? Number(s.entries) : DEFAULT_FEELER_SETTINGS.entries,
      interiorGuide: typeof s.interiorGuide === "boolean" ? s.interiorGuide : DEFAULT_FEELER_SETTINGS.interiorGuide,
      colors: s.colors === "original" || s.colors === "orange" ? s.colors : DEFAULT_FEELER_SETTINGS.colors,
      corners: s.corners === "original" || s.corners === "orange" ? s.corners : DEFAULT_FEELER_SETTINGS.corners,
    };
  } catch {
    return DEFAULT_FEELER_SETTINGS;
  }
}

/** A page drawn at its real size in inches, scaled down to fit the preview. */
function Scaled({ page, settings, heightPx }: { page: FeelerPage; settings: FeelerSettings; heightPx: number }) {
  const size = FEELER_SIZES[page.kind === "cover" ? settings.cover : settings.interior];
  const k = heightPx / (size.h * 96);
  return (
    <div className="fj-scaled" style={{ width: size.w * 96 * k, height: heightPx }}>
      <div style={{ transform: `scale(${k})`, transformOrigin: "0 0", width: size.w * 96, height: size.h * 96 }}>
        <FeelerPageView page={page} settings={settings} />
      </div>
    </div>
  );
}

/** Pages paired as they open: the cover alone, then left | right spreads. */
function spreadsOf(pages: FeelerPage[]): FeelerPage[][] {
  const out: FeelerPage[][] = [[pages[0]]];
  for (let i = 1; i < pages.length; i += 2) out.push(pages.slice(i, i + 2));
  return out;
}

type PrintJob = { what: "interior" | "cover" } | null;

/** Asks for the pack file (once per device) and keeps it. */
function PackPicker({ onPack, replacing }: { onPack: (p: FeelerPack) => void; replacing?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const pack = parsePack(text);
      await savePack(text).catch(() => undefined); // not kept (private window): it still opens for now
      onPack(pack);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-testid="feeler-pack-picker">
      {!replacing && (
        <p className="hint">The journal's words, cover and watercolor corners aren't kept in the studio's public code. Add your Feeler Journal pack file (<code>feeler-journal-pack.json</code>) once on this device and it's kept here.</p>
      )}
      <label className="btn btn--primary" style={{ display: "inline-block", cursor: "pointer" }}>
        {busy ? "Opening…" : replacing ? "Replace the pack…" : "Add the Feeler Journal pack…"}
        <input type="file" accept=".json,application/json" style={{ display: "none" }} onChange={(e) => void pick(e.target.files?.[0])} data-testid="feeler-pack-input" />
      </label>
      {error && <p className="hint" role="alert" style={{ color: "#a11" }}>{error}</p>}
    </div>
  );
}

export function FeelerJournalStudio({ onBack }: { onBack: () => void }) {
  const [pack, setPack] = useState<FeelerPack | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void loadSavedPack().then((p) => { if (live) setPack((cur) => cur ?? p); });
    return () => { live = false; };
  }, []);
  const [settings, setSettings] = useState<FeelerSettings>(loadSettings);
  const [zoom, setZoom] = useState(300);
  const [printing, setPrinting] = useState<PrintJob>(null);
  const set = <K extends keyof FeelerSettings>(k: K, v: FeelerSettings[K]) => setSettings((s) => ({ ...s, [k]: v }));
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ ...settings, defaults: FEELER_DEFAULTS_VERSION })); } catch { /* private mode: settings just aren't remembered */ }
  }, [settings]);

  const pages = useMemo(() => feelerPages(settings), [settings]);
  const spreads = useMemo(() => spreadsOf(pages), [pages]);
  const g = pageGeometry(settings.interior, "right");
  const interiorPages = pages.filter((p) => p.kind !== "cover");
  const hasOriginalCorners = !!(pack?.images.cornerTopOriginal && pack.images.cornerBottomOriginal);
  const hasOrangeCorners = !!(pack?.images.cornerTopOrange && pack.images.cornerBottomOrange);

  // Printing: only the chosen pages go to the printer, at the chosen size (Save as PDF).
  const styleRef = useRef<HTMLStyleElement | null>(null);
  useLayoutEffect(() => {
    if (!printing || !pack) return;
    const size = FEELER_SIZES[printing.what === "cover" ? settings.cover : settings.interior];
    const style = document.createElement("style");
    style.textContent = `@page { size: ${size.w}in ${size.h}in; margin: 0; } @media print { html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; } }`;
    document.head.appendChild(style);
    styleRef.current = style;
    document.body.classList.add("fj-printing");
    const done = () => {
      document.body.classList.remove("fj-printing");
      style.remove();
      setPrinting(null);
    };
    window.addEventListener("afterprint", done, { once: true });
    // Fonts and images load before the print dialog opens.
    const go = async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>(".fj-print-root img")).map((im) => (im.complete ? Promise.resolve() : im.decode().catch(() => undefined))));
      window.print();
    };
    void go();
    return () => window.removeEventListener("afterprint", done);
  }, [printing, pack, settings.cover, settings.interior]);

  if (!pack) {
    return (
      <div className="cover-studio lettering-studio" data-testid="feeler-studio">
        <header className="topbar">
          <button className="btn" onClick={onBack}>‹ Home</button>
          <div className="brand"><span className="brand-mark">D</span><span>The Feeler Journal</span></div>
          <span className="spacer" />
        </header>
        <div className="page-shell fj-studio">
          <section className="cover-panel">
            <h2 className="book-h">The Feeler Journal</h2>
            {pack === undefined ? <p className="hint">Opening…</p> : <PackPicker onPack={setPack} />}
          </section>
        </div>
      </div>
    );
  }

  return (
    <FeelerPackContext.Provider value={pack}>
    <div className="cover-studio lettering-studio" data-testid="feeler-studio">
      <header className="topbar">
        <button className="btn" onClick={onBack}>‹ Home</button>
        <div className="brand"><span className="brand-mark">D</span><span>The Feeler Journal</span></div>
        <span className="spacer" />
      </header>
      <div className="page-shell fj-studio">
        <section className="cover-panel">
          <h2 className="book-h">The Feeler Journal · Prototype 3</h2>
          <p className="hint">{pack.content.BRAND.subtitle}. Every page is laid out from the same margins (binding 0.75 in, outer 0.5 in, top and bottom 0.55 in, mirrored left and right), so any size works without redesigning a page.</p>
          <div className="fj-studio__bar">
            <label>Interior size
              <select value={settings.interior} onChange={(e) => set("interior", e.target.value as FeelerSizeId)} data-testid="feeler-interior-size">
                {SIZE_IDS.map((id) => <option key={id} value={id}>{FEELER_SIZES[id].label}</option>)}
              </select>
            </label>
            <label>Cover size
              <select value={settings.cover} onChange={(e) => set("cover", e.target.value as FeelerSizeId)} data-testid="feeler-cover-size">
                {SIZE_IDS.map((id) => <option key={id} value={id}>{FEELER_SIZES[id].label}</option>)}
              </select>
            </label>
            <label>Guided entries
              <select value={settings.entries} onChange={(e) => set("entries", Number(e.target.value))} data-testid="feeler-entries">
                {FEELER_ENTRY_OPTIONS.map((n) => <option key={n} value={n}>{n === 1 ? "1 (the 48-page prototype)" : `${n} entries`}</option>)}
              </select>
            </label>
            <label>Colors
              <select value={settings.colors} onChange={(e) => set("colors", e.target.value as FeelerColors)} data-testid="feeler-colors">
                <option value="plum">Deep plum and lavender (Dec 4)</option>
                <option value="original">Original wine and blush (Prototype 3)</option>
                <option value="orange">Plum and orange (Dec 5)</option>
              </select>
            </label>
            <label>Corner art
              <select value={settings.corners} onChange={(e) => set("corners", e.target.value as FeelerColors)} data-testid="feeler-corners" disabled={!hasOriginalCorners && !hasOrangeCorners}>
                <option value="plum">The cover's purple</option>
                <option value="original" disabled={!hasOriginalCorners}>Original wine watercolor</option>
                <option value="orange" disabled={!hasOrangeCorners}>Violet and orange watercolor (Dec 5)</option>
              </select>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <input type="checkbox" checked={settings.interiorGuide} onChange={(e) => set("interiorGuide", e.target.checked)} data-testid="feeler-guide" />
              Include the Interior Guide (review only)
            </label>
            <label>Preview size
              <input type="range" min={180} max={560} step={20} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
            </label>
          </div>
          <p className="hint" data-testid="feeler-summary">
            {pages.length} pages including the cover · {settings.entries} guided entr{settings.entries === 1 ? "y" : "ies"} of 10 pages · {g.lines} writing lines on a full page, {g.lineLength.toFixed(2)} in long beside the prompt column
          </p>
          {(!hasOriginalCorners || !hasOrangeCorners) && <p className="hint">This pack doesn't have every corner art set. Add the newest pack to choose {[!hasOriginalCorners && "the original wine", !hasOrangeCorners && "the violet and orange"].filter(Boolean).join(" or ")} corners.</p>}
          {settings.cover !== "8.5x11" && <p className="hint">The supplied cover is 8.5 × 11 in. At {FEELER_SIZES[settings.cover].label} it is centred and trimmed to fill the cover (never stretched); check that nothing important is cut.</p>}
          <div className="row">
            <button className="btn btn--primary" onClick={() => setPrinting({ what: "interior" })} data-testid="feeler-print-interior">Print the interior ({interiorPages.length} pages, {FEELER_SIZES[settings.interior].label})</button>
            <button className="btn" onClick={() => setPrinting({ what: "cover" })} data-testid="feeler-print-cover">Print the cover ({FEELER_SIZES[settings.cover].label})</button>
          </div>
          <p className="hint">In the print window choose “Save as PDF”, margins “None”, and turn on “Background graphics”.</p>
          <div className="row">
            <PackPicker onPack={setPack} replacing />
            <button className="btn" onClick={() => { void forgetPack().catch(() => undefined); setPack(null); }} data-testid="feeler-pack-forget">Remove the pack from this device</button>
          </div>
        </section>

        <div className="fj-spreads" data-testid="feeler-spreads">
          {spreads.map((sp) => (
            <div key={sp[0].pdf}>
              <div className="fj-spread">
                {sp.length === 1 && sp[0].side === "right" && sp[0].kind !== "cover" && <div style={{ width: (FEELER_SIZES[settings.interior].w / FEELER_SIZES[settings.interior].h) * zoom }} />}
                {sp.map((p) => <Scaled key={p.pdf} page={p} settings={settings} heightPx={zoom} />)}
              </div>
              <p className="fj-spread__cap">{sp.map((p) => (p.number === null ? (p.kind === "cover" ? "Cover" : "unnumbered") : `page ${p.number}`)).join(" | ")}</p>
            </div>
          ))}
        </div>
      </div>

      {printing && createPortal(
        <div className="fj-print-root fj-print">
          {printing.what === "cover" ? <CoverPage size={settings.cover} /> : interiorPages.map((p) => <FeelerPageView key={p.pdf} page={p} settings={settings} />)}
        </div>,
        document.body,
      )}
    </div>
    </FeelerPackContext.Provider>
  );
}
