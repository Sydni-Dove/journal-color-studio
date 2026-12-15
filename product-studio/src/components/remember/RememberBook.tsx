/**
 * The Memorial Book builder (refinement §2, §5, §11).
 *
 *   Book          title, subtitle, size, binding, design style (10), typography controls, Custom Design fonts/palette.
 *   Pages         covers, title page, dedication, contents, section dividers, chapter openings, scrapbook and blank
 *                 pages around the memorials, in one order: drag and drop (or Up / Down), duplicate, remove, a page
 *                 in another style, its own words and pictures. Pages changed in the editor are marked, with
 *                 "Reset this page to template".
 *   Preview       the book as it will print: REMEMBER's pages merged with the saved editor project (rebuild.ts), so
 *                 what is shown is what opens and exports. "Reset book design to template" is explicit, never automatic.
 */
import { useMemo, useRef, useState } from "react";
import { bookStyleId, printedMedia, stepIdOfItem } from "../../engines/remember/assemble";
import {
  BOOK_BINDINGS, BOOK_ITEM_KINDS, BOOK_SIZES, bookItems, entryTitle, layoutInfo, newId, storyText, withItems,
  type BookItem, type BookTypography, type MemorialBook, type MemorialMedia,
} from "../../engines/remember/model";
import { rebuildBook } from "../../engines/remember/rebuild";
import { designStyle } from "../../engines/remember/styles";
import { resolveDocument } from "../../engines/document/resolve";
import { importArtwork } from "../../engines/artwork/store";
import { FONT_CATALOG } from "../../presets/typography/typography";
import { PALETTES } from "../../presets/themes/palettes";
import { PageThumb } from "../preview/PageThumb";
import type { ProductProject } from "../../types/project";
import type { RememberStore } from "../../persistence/rememberStore";
import { StylePicker } from "./RememberDesign";

export type ProjectAccess = { load: (id: string) => ProductProject | null; save: (p: ProductProject) => void };
const now = () => new Date().toISOString();
const KIND_LABEL = Object.fromEntries(BOOK_ITEM_KINDS.map((k) => [k.id, k.label])) as Record<string, string>;

function Num({ label, value, placeholder, onChange, step = 0.5, min, max }: { label: string; value: number | undefined; placeholder: number; onChange: (v: number | undefined) => void; step?: number; min: number; max: number }) {
  return (
    <label className="field remember-num">
      <span>{label}</span>
      <input type="number" step={step} min={min} max={max} value={value ?? ""} placeholder={String(placeholder)} onChange={(e) => onChange(e.target.value === "" ? undefined : Math.max(min, Math.min(max, Number(e.target.value))))} aria-label={label} />
    </label>
  );
}

function TypographyControls({ book, set }: { book: MemorialBook; set: (p: Partial<MemorialBook>) => void }) {
  const S = designStyle(bookStyleId(book));
  const t = book.type ?? {};
  const put = (patch: Partial<BookTypography>) => set({ type: Object.fromEntries(Object.entries({ ...t, ...patch }).filter(([, v]) => v !== undefined && v !== "style")) as BookTypography });
  return (
    <details className="remember-type" data-testid="typography-controls">
      <summary>Typography{book.type && Object.keys(book.type).length ? " · customized" : ""}</summary>
      <p className="hint">Empty boxes follow the style ({S.label}). Text never shrinks to fit: long stories continue on more pages.</p>
      <div className="remember-grid4">
        <Num label="Title size (pt)" value={t.titlePt} placeholder={S.sizes.title} min={12} max={72} onChange={(titlePt) => put({ titlePt })} />
        <Num label="Subtitle size (pt)" value={t.subtitlePt} placeholder={Math.round(S.sizes.body * 1.25)} min={8} max={36} onChange={(subtitlePt) => put({ subtitlePt })} />
        <Num label="Date size (pt)" value={t.datePt} placeholder={S.sizes.date} min={7} max={24} onChange={(datePt) => put({ datePt })} />
        <Num label="Body size (pt)" value={t.bodyPt} placeholder={S.sizes.body} min={8} max={16} onChange={(bodyPt) => put({ bodyPt })} />
        <Num label="Line spacing (×)" value={t.lineSpacing} placeholder={S.sizes.lead} min={1.1} max={2.2} step={0.05} onChange={(lineSpacing) => put({ lineSpacing })} />
        <Num label="Paragraph spacing (lines)" value={t.paragraphSpacing} placeholder={0.6} min={0} max={2} step={0.1} onChange={(paragraphSpacing) => put({ paragraphSpacing })} />
        <Num label="Title letter spacing (em)" value={t.titleTracking} placeholder={S.titleTracking} min={-0.05} max={0.4} step={0.01} onChange={(titleTracking) => put({ titleTracking })} />
        <label className="field"><span>Alignment</span><select value={t.align ?? "style"} onChange={(e) => put({ align: e.target.value as BookTypography["align"] })} aria-label="Alignment"><option value="style">As the style has it</option><option value="left">Left</option><option value="center">Centered</option></select></label>
        <label className="field"><span>Headings</span><select value={t.heading ?? "style"} onChange={(e) => put({ heading: e.target.value as BookTypography["heading"] })} aria-label="Heading typography"><option value="style">As the style has it</option><option value="caps">Capitals</option><option value="italic">Italic</option><option value="script">Script</option></select></label>
        <label className="field"><span>Captions</span><select value={t.captions ?? "style"} onChange={(e) => put({ captions: e.target.value as BookTypography["captions"] })} aria-label="Caption typography"><option value="style">As the style has it</option><option value="print">Small print</option><option value="handwritten">Handwritten</option><option value="serif-italic">Serif italic</option></select></label>
        <label className="field"><span>Scripture</span><select value={t.scripture ?? "style"} onChange={(e) => put({ scripture: e.target.value as BookTypography["scripture"] })} aria-label="Scripture typography"><option value="style">As the style has it</option><option value="italic-serif">Italic serif</option><option value="script">Script</option><option value="caps">Capitals</option></select></label>
      </div>
      {book.type && <button className="btn btn--ghost" onClick={() => set({ type: undefined })}>Typography back to the style</button>}
    </details>
  );
}

function CustomDesign({ book, set }: { book: MemorialBook; set: (p: Partial<MemorialBook>) => void }) {
  const c = book.custom ?? {};
  const put = (patch: Partial<NonNullable<MemorialBook["custom"]>>) => set({ custom: { ...c, ...patch } });
  const fonts = (cats: string[]) => FONT_CATALOG.filter((f) => cats.includes(f.category)).map((f) => f.family);
  return (
    <div className="remember-grid4" data-testid="custom-design">
      <label className="field"><span>Heading font</span><select value={c.heading ?? "Playfair Display"} onChange={(e) => put({ heading: e.target.value })} aria-label="Heading font">{fonts(["serif", "display", "sans-serif", "script"]).map((f) => <option key={f}>{f}</option>)}</select></label>
      <label className="field"><span>Body font</span><select value={c.body ?? "Lora"} onChange={(e) => put({ body: e.target.value })} aria-label="Body font">{fonts(["serif", "sans-serif"]).map((f) => <option key={f}>{f}</option>)}</select></label>
      <label className="field"><span>Script font</span><select value={c.script ?? "Great Vibes"} onChange={(e) => put({ script: e.target.value })} aria-label="Script font">{fonts(["script", "handwritten"]).map((f) => <option key={f}>{f}</option>)}</select></label>
      <label className="field"><span>Palette</span><select value={c.paletteId ?? "dove-signature"} onChange={(e) => put({ paletteId: e.target.value })} aria-label="Palette">{PALETTES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
    </div>
  );
}

async function addPictures(files: FileList, say: (m: string) => void): Promise<MemorialMedia[]> {
  const out: MemorialMedia[] = [];
  for (const f of [...files]) {
    const r = await importArtwork(f);
    if (!r.ok) { say(`${f.name}: ${r.error}`); continue; }
    out.push({ id: newId("pic"), assetId: r.asset.id, name: r.asset.name, mime: r.asset.mime, w: r.asset.widthPx, h: r.asset.heightPx, caption: "", kind: "photo", fit: "fill", crop: { x: 0.5, y: 0.5, zoom: 1 } });
  }
  return out;
}

function ItemEditor({ item, change, say }: { item: BookItem; change: (p: Partial<BookItem>) => void; say: (m: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const words = item.kind !== "blank" && item.kind !== "contents";
  const pics = ["cover", "divider", "chapter", "scrapbook", "back-cover"].includes(item.kind);
  return (
    <div className="remember-item-editor">
      {words && (
        <div className="row">
          <label className="field" style={{ flex: 1 }}><span>Title</span><input value={item.title ?? ""} placeholder={item.kind === "cover" || item.kind === "title" ? "The book's title" : ""} onChange={(e) => change({ title: e.target.value || undefined })} aria-label="Page title" /></label>
          {item.kind !== "dedication" && item.kind !== "scrapbook" && <label className="field" style={{ flex: 1 }}><span>Subtitle</span><input value={item.subtitle ?? ""} onChange={(e) => change({ subtitle: e.target.value || undefined })} aria-label="Page subtitle" /></label>}
        </div>
      )}
      {(item.kind === "dedication" || item.kind === "chapter" || item.kind === "back-cover" || item.kind === "scrapbook" || item.kind === "divider") && (
        <label className="field"><span>{item.kind === "dedication" ? "Dedication" : item.kind === "scrapbook" ? "Note" : "Words"}</span><textarea rows={3} value={item.text ?? ""} onChange={(e) => change({ text: e.target.value })} aria-label="Page words" /></label>
      )}
      {pics && (
        <div className="row">
          <button className="btn btn--ghost" onClick={() => input.current?.click()}>Add pictures</button>
          <input ref={input} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={async (e) => { if (e.target.files) { const m = await addPictures(e.target.files, say); change({ media: [...(item.media ?? []), ...m] }); } e.target.value = ""; }} />
          {(item.media ?? []).map((m, i) => (
            <span key={m.id} className="remember-item-pic">
              <input value={m.caption} placeholder={`Caption ${i + 1}`} onChange={(e) => change({ media: (item.media ?? []).map((x) => (x.id === m.id ? { ...x, caption: e.target.value } : x)) })} aria-label={`Picture ${i + 1} caption`} />
              <button className="btn btn--ghost" onClick={() => change({ media: (item.media ?? []).filter((x) => x.id !== m.id) })} aria-label={`Remove picture ${i + 1}`}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function BookBuilder({ id, store, save, say, onOpenProject, onEntry, projects, useStore }: {
  id: string; store: RememberStore; save: (fn: () => void) => void; say: (m: string) => void;
  onOpenProject: (p: ProductProject, o: { export?: boolean }) => void; onEntry: (id: string) => void; projects: ProjectAccess;
  useStore: <T>(store: RememberStore, read: () => T) => T;
}) {
  const book = useStore(store, () => store.book(id));
  const entries = useStore(store, () => store.entries());
  const [rev, setRev] = useState(0);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const rebuilt = useMemo(() => (book ? rebuildBook(book, entries, book.projectId ? projects.load(book.projectId) : null) : null), [book, entries, rev, projects]);
  const doc = useMemo(() => (rebuilt ? resolveDocument(rebuilt.project) : null), [rebuilt]);
  if (!book || !doc || !rebuilt) return <main className="card"><p>This book was removed.</p></main>;
  const set = (patch: Partial<MemorialBook>) => save(() => store.saveBook({ ...book, ...patch, updatedAt: now() }));
  const items = bookItems(book);
  const setItems = (list: BookItem[]) => save(() => store.saveBook({ ...withItems(book, list), updatedAt: now() }));
  const byId = new Map(entries.map((e) => [e.id, e] as const));
  const notIn = entries.filter((e) => !book.entries.includes(e.id));
  const move = (from: number, to: number) => { const list = [...items]; const [x] = list.splice(from, 1); list.splice(Math.max(0, Math.min(list.length, to)), 0, x); setItems(list); };
  const change = (itemId: string, patch: Partial<BookItem>) => setItems(items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)));
  const customized = new Set(rebuilt.customized);
  const firstPage = new Map<string, number>();
  doc.recipe.pages.forEach((p) => { if (p.recipeItemId && !firstPage.has(p.recipeItemId)) firstPage.set(p.recipeItemId, p.pageNumber); });
  const pages = doc.recipe.pages.length;

  const open = (exp: boolean) => {
    const before = book.projectId ? projects.load(book.projectId) : null;
    const r = rebuildBook(book, entries, before);
    save(() => store.saveBook({ ...book, projectId: r.project.id, generated: r.state, updatedAt: now() }));
    onOpenProject(r.project, { export: exp });
  };
  const reset = (what: string[] | "all", label: string) => {
    if (!book.projectId) return;
    if (!window.confirm(what === "all" ? "Put the whole book's design back to its template? Fonts, colors and every page's editor changes go back; your memorials, pictures and pages you added stay." : `Put “${label}” back to its template? Its editor changes go; its words and pictures stay as they are in REMEMBER.`)) return;
    const r = rebuildBook(book, entries, projects.load(book.projectId), what);
    projects.save(r.project);
    save(() => store.saveBook({ ...book, generated: r.state, updatedAt: now() }));
    setRev((n) => n + 1);
    say(what === "all" ? "The book's design is back to its template." : `“${label}” is back to its template.`);
  };
  const itemName = (it: BookItem) => (it.kind === "entry" ? entryTitle(byId.get(it.entryId!)!) : it.title || KIND_LABEL[it.kind] || "Page");

  return (
    <main className="remember-book-builder" data-testid="book-builder">
      <section className="card">
        <h2>Book</h2>
        <div className="row">
          <label className="field" style={{ flex: 1 }}><span>Title</span><input value={book.title} onChange={(e) => set({ title: e.target.value })} aria-label="Book title" data-testid="book-title" /></label>
          <label className="field" style={{ flex: 1 }}><span>Subtitle</span><input value={book.subtitle} onChange={(e) => set({ subtitle: e.target.value })} aria-label="Book subtitle" /></label>
        </div>
        <div className="row">
          <label className="field"><span>Size</span><select value={book.sizeId} onChange={(e) => set({ sizeId: e.target.value })} aria-label="Book size">{BOOK_SIZES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          <label className="field"><span>Binding</span><select value={book.binding} onChange={(e) => set({ binding: e.target.value as MemorialBook["binding"] })} aria-label="Book binding">{BOOK_BINDINGS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        </div>
        <StylePicker value={bookStyleId(book)} onChange={(style) => set({ style })} label="Book design style" />
        {book.style === "custom" && <CustomDesign book={book} set={set} />}
        <TypographyControls book={book} set={set} />
        <p className="hint" data-testid="book-count">{pages} page{pages === 1 ? "" : "s"} · {Math.ceil(pages / 2)} double-sided sheet{Math.ceil(pages / 2) === 1 ? "" : "s"}{customized.size ? ` · ${customized.size} page${customized.size === 1 ? "" : "s"} customized in the editor` : ""}</p>
        <div className="row">
          <button className="btn btn--primary" disabled={!book.entries.length} onClick={() => open(false)} data-testid="book-editor">Open the book in the page editor</button>
          <button className="btn" disabled={!book.entries.length} onClick={() => open(true)} data-testid="book-export">Export the book (PDF / PNG / selected pages)</button>
          {book.projectId && <button className="btn btn--ghost" onClick={() => reset("all", book.title)} data-testid="reset-book">Reset book design to template</button>}
          <button className="btn btn--ghost" onClick={() => { if (window.confirm(`Delete the book “${book.title}”? Its memorials are kept.`)) { store.removeBook(book.id); say("Book deleted. Its memorials are kept."); } }}>Delete book</button>
        </div>
        <p className="hint">Changes made in the editor (fonts, colors, crops, wording, pages added there) are kept when memorials are added, edited or reordered here. Nothing resets unless you choose Reset.</p>
      </section>

      <section className="card">
        <h2>Pages, in order</h2>
        <p className="hint">Drag a page to move it, or use Up and Down. The same memorial can be in many books; it isn't copied.</p>
        <ol className="remember-book-entries" data-testid="book-items">
          {items.map((it, i) => {
            const sid = stepIdOfItem(it);
            const e = it.kind === "entry" ? byId.get(it.entryId!) : undefined;
            if (it.kind === "entry" && !e) return null;
            return (
              <li key={it.id} data-item={it.id} data-kind={it.kind} draggable onDragStart={() => setDrag(i)} onDragOver={(ev) => ev.preventDefault()} onDrop={() => { if (drag !== null && drag !== i) move(drag, i); setDrag(null); }} className={drag === i ? "is-dragging" : undefined}>
                <span className="remember-drag" aria-hidden>⋮⋮</span>
                <span className="remember-item-page hint">{firstPage.get(sid) ? `p. ${firstPage.get(sid)}` : ""}</span>
                {e ? <button className="btn btn--ghost" onClick={() => onEntry(e.id)}>{entryTitle(e)}</button> : <button className="btn btn--ghost" onClick={() => setOpenItem(openItem === it.id ? null : it.id)} aria-expanded={openItem === it.id}>{itemName(it)}</button>}
                <span className="hint">{e ? `${layoutInfo(e.layout).name} · ${printedMedia(e).length} picture${printedMedia(e).length === 1 ? "" : "s"} · ${storyText(e).split(/\s+/).filter(Boolean).length} words` : KIND_LABEL[it.kind]}</span>
                {customized.has(sid) && <span className="remember-badge" title="Changed in the page editor; kept when the book is rebuilt." data-testid="customized-badge">Customized</span>}
                <span className="spacer" />
                <select value={it.style ?? ""} onChange={(ev) => change(it.id, { style: (ev.target.value || undefined) as BookItem["style"] })} aria-label={`Style of ${itemName(it)}`} className="remember-item-style">
                  <option value="">Book style</option>
                  {["luxury-editorial", "classic-memorial", "modern-scrapbook", "vintage-keepsake", "feminine-botanical", "minimalist-photo", "burgundy-gold", "annual-yearbook", "clean-print"].map((s) => <option key={s} value={s}>{designStyle(s).label}</option>)}
                </select>
                <button className="btn btn--ghost" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${itemName(it)} up`}>Up</button>
                <button className="btn btn--ghost" disabled={i === items.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${itemName(it)} down`}>Down</button>
                {it.kind !== "entry" && <button className="btn btn--ghost" onClick={() => { const list = [...items]; list.splice(i + 1, 0, { ...structuredClone(it), id: newId("page") }); setItems(list); }} aria-label={`Duplicate ${itemName(it)}`}>Duplicate</button>}
                {customized.has(sid) && <button className="btn btn--ghost" onClick={() => reset([sid], itemName(it))} data-testid="reset-page">Reset this page to template</button>}
                <button className="btn btn--ghost" onClick={() => setItems(items.filter((x) => x.id !== it.id))}>{it.kind === "entry" ? "Remove from book" : "Remove"}</button>
                {openItem === it.id && it.kind !== "entry" && <ItemEditor item={it} change={(p) => change(it.id, p)} say={say} />}
              </li>
            );
          })}
        </ol>
        <div className="row">
          {notIn.length > 0 && (
            <select value="" onChange={(e) => e.target.value && setItems([...items, { id: `entry-${e.target.value}`, kind: "entry", entryId: e.target.value }])} aria-label="Add a memorial" data-testid="add-to-book">
              <option value="">Add a memorial…</option>
              {notIn.map((e) => <option key={e.id} value={e.id}>{entryTitle(e)}</option>)}
            </select>
          )}
          <select value="" onChange={(e) => { if (!e.target.value) return; const it: BookItem = { id: newId("page"), kind: e.target.value as BookItem["kind"] }; const list = [...items]; list.splice(it.kind === "cover" ? 0 : items.length, 0, it); setItems(list); setOpenItem(it.id); }} aria-label="Add a page" data-testid="add-page">
            <option value="">Add a page…</option>
            {BOOK_ITEM_KINDS.map((k) => <option key={k.id} value={k.id} title={k.hint}>{k.label}</option>)}
          </select>
        </div>
      </section>

      <section className="card">
        <h2>Preview</h2>
        <div className="remember-pages" data-testid="book-pages">
          {doc.recipe.pages.map((p, i) => (
            <figure key={p.key} data-page={i + 1}>
              <PageThumb doc={doc} index={i} heightPx={220} />
              <figcaption className="hint">{i + 1}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}
