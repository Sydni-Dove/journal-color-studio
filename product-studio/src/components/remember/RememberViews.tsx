/**
 * REMEMBER views beyond the wizard and the book builder:
 *
 *   EncourageView     Encourage Yourself (spec §10): name what you're facing or pick an area; your own earlier memorials
 *                     that speak to it (approved categories and your actual words), with their date, pictures, what you
 *                     learned, scriptures, reflection and related entries; a printable page from the ones you choose.
 *   YearView          My Year With God (spec §12): a date range, entries listed with none pre-chosen, suggestions from
 *                     their own words (local or the ChatGPT round trip), editable; a presentation style; collage
 *                     pictures; then a recap memorial and a book.
 *   TemplateGallery   every style and layout variation with fictional sample memorials and painted sample pictures,
 *                     or with one of your own memorials ("Preview with my content"); nothing is saved.
 */
import { useEffect, useMemo, useState } from "react";
import { assembleBook } from "../../engines/remember/assemble";
import { encouragementBook, ENCOURAGE_AREAS, findEncouragement, learnedOf, scripturesOf } from "../../engines/remember/encourage";
import { COLLECTIONS, entryTitle, eventDate, newBook, type CollectionId, type DesignStyleId, type MemorialEntry, type MemorialMedia } from "../../engines/remember/model";
import { collageSuggestions, entriesInRange, localReview, parseReview, recapEntry, REVIEW_HEADINGS, REVIEW_STYLES, reviewBook, reviewPrompt, whenOf, type Review } from "../../engines/remember/review";
import { SAMPLES, sampleEntry } from "../../engines/remember/samples";
import { DESIGN_STYLES, LAYOUT_VARIANTS } from "../../engines/remember/styles";
import { resolveDocument } from "../../engines/document/resolve";
import { useArtworkUrl } from "../../engines/artwork/store";
import { launchChatGpt } from "../../engines/cover/launch";
import { PageThumb } from "../preview/PageThumb";
import type { ProductProject } from "../../types/project";
import type { RememberStore } from "../../persistence/rememberStore";
import { samplePhoto } from "./samplePhotos";

type Open = (p: ProductProject, o: { export?: boolean }) => void;

function Pic({ m }: { m: MemorialMedia }) {
  const { url } = useArtworkUrl(m.rotatedAssetId ?? m.assetId);
  return url ? <img src={url} alt={m.caption || m.name} style={{ height: 96, borderRadius: 4 }} /> : null;
}

export function EncourageView({ entries, onEntry, onOpenProject }: { entries: MemorialEntry[]; onEntry: (id: string) => void; onOpenProject: Open }) {
  const [area, setArea] = useState("");
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const matches = useMemo(() => (area || text.trim() ? findEncouragement(entries, { area, text }) : []), [entries, area, text]);
  const favorites = entries.filter((e) => e.favorite && e.status !== "archived");
  const facing = [ENCOURAGE_AREAS.find((a) => a.id === area)?.label, text.trim()].filter(Boolean).join(" · ");
  const byId = new Map(entries.map((e) => [e.id, e] as const));
  const print = (exp: boolean) => {
    const list = chosen.map((id) => byId.get(id)).filter((e): e is MemorialEntry => !!e);
    onOpenProject(assembleBook(encouragementBook(list, facing, { id: "encourage-yourself" }), list, "encourage-yourself"), { export: exp });
  };
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <main className="remember-home" data-testid="encourage">
      <section className="card remember-hero">
        <h1>Encourage Yourself</h1>
        <p className="lead">“But David encouraged himself in the LORD his God.” (1 Samuel 30:6, KJV) Before Goliath, he remembered the lion and the bear (1 Samuel 17:34–37).</p>
        <p className="hint">This finds your own memorials. It never writes new testimonies, promises outcomes, or puts words in God's mouth.</p>
        <div className="row">
          <label className="field"><span>An area of life</span><select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area of life" data-testid="encourage-area"><option value="">Choose…</option>{ENCOURAGE_AREAS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
          <label className="field" style={{ flex: 1 }}><span>Or what you're facing, in your words</span><input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. waiting on an answer about the business loan" aria-label="What I'm facing" data-testid="encourage-text" /></label>
        </div>
      </section>
      {(area || text.trim()) && (
        <section className="card">
          <h2>{matches.length ? `${matches.length} time${matches.length === 1 ? "" : "s"} God was faithful` : "Nothing matched yet"}</h2>
          {!matches.length && <p className="hint">Try another area, or other words. Only memorials you've written can come up here.</p>}
          <ol className="remember-encourage-list" data-testid="encourage-results">
            {matches.map(({ entry: e, because }) => {
              const learned = learnedOf(e);
              const related = (e.related ?? []).map((id) => byId.get(id)).filter((x): x is MemorialEntry => !!x);
              return (
                <li key={e.id} className="remember-encourage" data-entry={e.id}>
                  <label className="check"><input type="checkbox" checked={chosen.includes(e.id)} onChange={() => toggle(e.id)} aria-label={`Include ${entryTitle(e)}`} /> Include on my encouragement page</label>
                  <h3><button className="btn btn--ghost" onClick={() => onEntry(e.id)}>{entryTitle(e)}</button></h3>
                  <p className="hint">{eventDate(e) || `Captured ${e.createdAt.slice(0, 10)}`} · found by {because.join(", ")}</p>
                  {e.media.length > 0 && <div className="row">{e.media.slice(0, 4).map((m) => <Pic key={m.id} m={m} />)}</div>}
                  <blockquote className="remember-quote">{(e.sources[0]?.text ?? "").slice(0, 420)}{(e.sources[0]?.text ?? "").length > 420 ? "…" : ""}</blockquote>
                  {learned && <p><strong>What I learned:</strong> {learned}</p>}
                  {scripturesOf(e).length > 0 && <p><strong>Scriptures I recorded:</strong> {scripturesOf(e).join("; ")}</p>}
                  {e.reflection?.trim() && <p><strong>My reflection:</strong> {e.reflection}</p>}
                  {related.length > 0 && <p className="hint">Related: {related.map((r) => entryTitle(r)).join(", ")}</p>}
                </li>
              );
            })}
          </ol>
          <div className="row">
            <button className="btn btn--primary" disabled={!chosen.length} onClick={() => print(false)} data-testid="encourage-open">Make a printable page ({chosen.length})</button>
            <button className="btn" disabled={!chosen.length} onClick={() => print(true)}>Export it (PDF / PNG)</button>
          </div>
        </section>
      )}
      {favorites.length > 0 && (
        <section className="card">
          <h2>Favorites to return to</h2>
          <ul className="remember-list">{favorites.map((e) => <li key={e.id}><button className="btn btn--ghost" onClick={() => onEntry(e.id)}>{entryTitle(e)}</button> <span className="hint">{eventDate(e)}</span></li>)}</ul>
        </section>
      )}
    </main>
  );
}

function ask(prompt: string, say: (m: string) => void) {
  navigator.clipboard?.writeText(prompt).catch(() => {});
  const r = launchChatGpt(prompt, (url, target) => window.open(url, target));
  say(r === "launched" ? "ChatGPT opened with the prompt (also copied). Paste its whole answer back here." : "The prompt is copied: open ChatGPT, paste it, then paste the answer back here.");
}

export function YearView({ store, entries, save, say, onBook }: { store: RememberStore; entries: MemorialEntry[]; save: (fn: () => void) => void; say: (m: string) => void; onBook: (id: string) => void }) {
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(`${year}-12-31`);
  const [season, setSeason] = useState(String(year));
  const [chosen, setChosen] = useState<string[]>([]);
  const [collection, setCollection] = useState<CollectionId | "">("");
  const [review, setReview] = useState<Review>({});
  const [paste, setPaste] = useState("");
  const [style, setStyle] = useState(REVIEW_STYLES[0].id);
  const [pics, setPics] = useState<string[] | null>(null);
  const inRange = entriesInRange(entries, from, to).filter((e) => !collection || (e.collections ?? []).includes(collection));
  const sel = inRange.filter((e) => chosen.includes(e.id));
  const suggested = collageSuggestions(sel, 12);
  const collage = pics ? suggested.filter((m) => pics.includes(m.id)) : suggested;
  const generate = () => {
    const recap = recapEntry(review, season, collage, { from, to });
    const book = reviewBook(recap, sel, season, REVIEW_STYLES.find((s) => s.id === style)!.style);
    save(() => { store.saveEntry(recap); store.saveBook(book); });
    say("Your recap memorial and book are made. Everything in them can still be edited.");
    onBook(book.id);
  };
  return (
    <main className="remember-home" data-testid="year-view">
      <section className="card remember-hero">
        <h1>My Year With God</h1>
        <p className="lead">A season in review, from your own memorials. Nothing is included until you choose it.</p>
        <div className="row">
          <label className="field"><span>From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" /></label>
          <label className="field"><span>To</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" /></label>
          <label className="field"><span>Season name</span><input value={season} onChange={(e) => setSeason(e.target.value)} aria-label="Season name" /></label>
          <label className="field"><span>Collection</span><select value={collection} onChange={(e) => setCollection(e.target.value as CollectionId | "")} aria-label="Collection filter"><option value="">All</option>{COLLECTIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        </div>
      </section>
      <section className="card">
        <h2>1. Choose the memorials ({sel.length} of {inRange.length})</h2>
        <ul className="remember-list" data-testid="year-entries">
          {inRange.map((e) => <li key={e.id}><label className="check"><input type="checkbox" checked={chosen.includes(e.id)} onChange={() => setChosen((c) => (c.includes(e.id) ? c.filter((x) => x !== e.id) : [...c, e.id]))} aria-label={`Include ${entryTitle(e)}`} /> {entryTitle(e)} <span className="hint">{whenOf(e)} · {e.categories.join(", ")}</span></label></li>)}
        </ul>
        {!inRange.length && <p className="hint">No memorials in that range.</p>}
      </section>
      <section className="card">
        <h2>2. Review the season</h2>
        <p className="hint">Suggestions come only from the memorials you chose. Edit or clear anything.</p>
        <div className="row">
          <button className="btn" disabled={!sel.length} onClick={() => setReview(localReview(sel))} data-testid="year-suggest">Suggest from my entries</button>
          <button className="btn" disabled={!sel.length} onClick={() => ask(reviewPrompt(sel, season), say)}>Ask ChatGPT (copies the prompt)</button>
        </div>
        <label className="field"><span>Paste ChatGPT's answer</span><textarea rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="ChatGPT answer" /></label>
        <button className="btn btn--ghost" disabled={!paste.trim()} onClick={() => { setReview((r) => ({ ...r, ...Object.fromEntries(Object.entries(parseReview(paste)).filter(([, v]) => v.trim())) })); setPaste(""); }}>Use the answer</button>
        <div className="remember-grid2">
          {REVIEW_HEADINGS.map((h) => <label key={h.id} className="field"><span>{h.label}</span><textarea rows={3} value={review[h.id] ?? ""} onChange={(e) => setReview((r) => ({ ...r, [h.id]: e.target.value }))} aria-label={h.label} data-heading={h.id} /></label>)}
        </div>
      </section>
      <section className="card">
        <h2>3. Presentation and collage</h2>
        <label className="field"><span>Presentation style</span><select value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Presentation style">{REVIEW_STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
        <p className="hint">Collage pictures suggested from the memorials you chose (untick any).</p>
        <div className="row">{suggested.map((m) => <label key={m.id} className="check remember-collage-pick"><input type="checkbox" checked={!pics || pics.includes(m.id)} onChange={() => setPics((p) => { const cur = p ?? suggested.map((x) => x.id); return cur.includes(m.id) ? cur.filter((x) => x !== m.id) : [...cur, m.id]; })} /> <Pic m={m} /></label>)}</div>
        <button className="btn btn--primary" disabled={!sel.length || !Object.values(review).some((v) => v.trim())} onClick={generate} data-testid="year-generate">Make the recap and the book</button>
      </section>
    </main>
  );
}

export function TemplateGallery({ entries }: { entries: MemorialEntry[] }) {
  const [ids, setIds] = useState<Record<string, string> | null>(null);
  const [style, setStyle] = useState<DesignStyleId>("luxury-editorial");
  const [mine, setMine] = useState("");
  const [allVariants, setAllVariants] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const out: Record<string, string> = {};
      for (const s of SAMPLES) for (const p of s.pics) out[`${p.scene}-${p.w}x${p.h}`] = await samplePhoto(p);
      if (live) setIds(out);
    })();
    return () => { live = false; };
  }, []);
  const samples = useMemo(() => (ids ? SAMPLES.map((s) => ({ s, e: sampleEntry(s, (p) => ids[`${p.scene}-${p.w}x${p.h}`]) })) : []), [ids]);
  const own = entries.find((e) => e.id === mine);
  const list: { label: string; e: MemorialEntry }[] = own
    ? (allVariants ? LAYOUT_VARIANTS[own.layout].map((v) => ({ label: v.label, e: { ...own, design: { ...(own.design ?? {}), variant: v.id, style } } })) : [{ label: entryTitle(own), e: { ...own, design: { ...(own.design ?? {}), style } } }])
    : allVariants
      ? samples.flatMap(({ s, e }) => LAYOUT_VARIANTS[e.layout].map((v) => ({ label: `${s.kind} · ${v.label}`, e: { ...e, design: { ...(e.design ?? {}), variant: v.id } } })))
      : samples.map(({ s, e }) => ({ label: s.kind, e }));
  return (
    <main className="remember-home" data-testid="template-gallery">
      <section className="card remember-hero">
        <h1>Page templates</h1>
        <p className="hint">Fictional sample memorials with painted sample pictures, in every style. Choose one of your memorials to see it in these designs before you commit; nothing changes until you choose a style in the memorial or the book.</p>
        <div className="row">
          <label className="field"><span>Style</span><select value={style} onChange={(e) => setStyle(e.target.value as DesignStyleId)} aria-label="Gallery style" data-testid="gallery-style">{DESIGN_STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          <label className="field"><span>Preview with</span><select value={mine} onChange={(e) => setMine(e.target.value)} aria-label="Preview with" data-testid="gallery-mine"><option value="">Sample memorials</option>{entries.map((e) => <option key={e.id} value={e.id}>My memorial: {entryTitle(e)}</option>)}</select></label>
          <label className="check"><input type="checkbox" checked={allVariants} onChange={(e) => setAllVariants(e.target.checked)} /> Every layout variation</label>
        </div>
        <p className="hint">{DESIGN_STYLES.find((s) => s.id === style)?.hint}</p>
      </section>
      {!ids && !own ? <p className="hint">Painting the sample pictures…</p> : (
        <section className="remember-gallery" data-testid="gallery-pages">
          {list.map(({ label, e }, i) => <GalleryPage key={`${style}-${i}-${label}`} label={label} entry={e} style={style} />)}
        </section>
      )}
    </main>
  );
}

function GalleryPage({ label, entry, style }: { label: string; entry: MemorialEntry; style: DesignStyleId }) {
  const project = useMemo(() => assembleBook({ ...newBook({ id: `gallery-${entry.id}`, title: entryTitle(entry), style }), titlePage: false, entries: [entry.id], items: [{ id: `entry-${entry.id}`, kind: "entry", entryId: entry.id }] }, [entry]), [entry, style]);
  const doc = useMemo(() => resolveDocument(project), [project]);
  return (
    <figure className="remember-gallery__page" data-sample={entry.id}>
      <div className="row">{doc.recipe.pages.slice(0, 2).map((_, i) => <PageThumb key={i} doc={doc} index={i} heightPx={340} />)}</div>
      <figcaption><strong>{label}</strong> <span className="hint">{doc.recipe.pages.length} page{doc.recipe.pages.length === 1 ? "" : "s"}</span></figcaption>
    </figure>
  );
}
