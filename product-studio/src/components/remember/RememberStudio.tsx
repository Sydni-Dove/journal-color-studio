/**
 * REMEMBER (Phase 1) — the personal memorial builder inside Product Studio.
 *
 *   Dashboard       create a memorial (or a quick capture), create a book; unfinished entries, my entries, my books
 *                   (cover thumbnails: their real title pages), the media library, recently edited.
 *   Memorial wizard eight steps, saved as you go: Capture → Understand → Writing style → Categories → Visual reminders
 *                   → Layout (real page previews) → Customize (opens the Product Studio page editor) → Save or export.
 *   Book builder    title, size, design preset, entries in order (one entry can be in many books), then the editor /
 *                   the existing export for the whole book.
 *
 * Saved on this device (persistence/rememberStore.ts); pictures and original recordings in the device file store.
 * AI help is the studio's ChatGPT round trip (copy the prompt, paste the answer): no paid service, nothing invented.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { holdItem } from "../../persistence/itemBases";
import { assembleBook, printedMedia } from "../../engines/remember/assemble";
import {
  BOOK_BINDINGS, BOOK_PRESETS, BOOK_SIZES, DEFAULT_CATEGORIES, entryTitle, eventDate, FIELDS, layoutInfo, MEMORIAL_LAYOUTS, newBook, newEntry, newId, originalText, STATUSES, storyText, WRITING_STYLES,
  type CaptureSource, type FieldOrigin, type MemorialBook, type MemorialEntry, type MemorialLayoutId, type MemorialMedia,
} from "../../engines/remember/model";
import { localReading, organizePrompt, parseOrganized, parseStructured, REFLECTION_HEADINGS, stylePrompt } from "../../engines/remember/organize";
import { recommendLayouts } from "../../engines/remember/recommend";
import { localRememberStore, type RememberStore } from "../../persistence/rememberStore";
import { extractDocumentText, UPLOAD_ACCEPT } from "../../engines/import/documentText";
import { importArtwork, putArtworkFile, useArtworkUrl } from "../../engines/artwork/store";
import { launchChatGpt } from "../../engines/cover/launch";
import { resolveDocument } from "../../engines/document/resolve";
import { PageThumb } from "../preview/PageThumb";
import type { ProductProject } from "../../types/project";
import "./remember.css";

type Props = {
  onBack: () => void;
  /** Open a project made from a memorial or a book in the page editor (export: start in Print / Save PDF). */
  onOpenProject: (project: ProductProject, opts: { export?: boolean }) => void;
  store?: RememberStore;
};
type View = { kind: "home" } | { kind: "entry"; id: string } | { kind: "book"; id: string } | { kind: "media" };

const STEPS = ["Capture", "Understand", "Writing style", "Categories", "Visual reminders", "Layout", "Customize", "Save or export"];
const now = () => new Date().toISOString();

function useStore<T>(store: RememberStore, read: () => T): T {
  const cache = useRef<{ v: T; key: string } | null>(null);
  return useSyncExternalStore(
    (l) => store.subscribe(l),
    () => {
      const v = read();
      const key = JSON.stringify(v);
      if (!cache.current || cache.current.key !== key) cache.current = { v, key };
      return cache.current.v;
    },
  );
}

export function RememberStudio({ onBack, onOpenProject, store = localRememberStore }: Props) {
  const [view, setView] = useState<View>({ kind: "home" });
  const [message, setMessage] = useState<string | null>(null);
  const say = (m: string) => {
    setMessage(m);
    window.setTimeout(() => setMessage((x) => (x === m ? null : x)), 4000);
  };
  const save = (fn: () => void) => {
    try {
      fn();
    } catch {
      say("Not saved: this browser's storage is full. Remove pictures you no longer need, or export your books.");
    }
  };
  const create = (quick = false) => {
    const e = newEntry({ quick });
    save(() => store.saveEntry(e));
    setView({ kind: "entry", id: e.id });
  };
  const createBook = () => {
    const b = newBook();
    save(() => store.saveBook(b));
    setView({ kind: "book", id: b.id });
  };
  return (
    <div className="cover-studio remember" data-testid="remember">
      <header className="topbar">
        <button className="btn" onClick={view.kind === "home" ? onBack : () => setView({ kind: "home" })}>{view.kind === "home" ? "‹ Home" : "‹ REMEMBER"}</button>
        <div className="brand"><span className="brand-mark">D</span><span>REMEMBER</span></div>
        <span className="hint" title="Signed in, entries, books, pictures and recordings also save privately to your account.">Saved on this device · and privately online when signed in</span>
      </header>
      {message && <div className="update-banner" role="status"><span>{message}</span></div>}
      {view.kind === "home" && <Dashboard store={store} onEntry={(id) => setView({ kind: "entry", id })} onBook={(id) => setView({ kind: "book", id })} onCreate={create} onCreateBook={createBook} onMedia={() => setView({ kind: "media" })} save={save} />}
      {view.kind === "entry" && <EntryWizard key={view.id} id={view.id} store={store} save={save} say={say} onDone={() => setView({ kind: "home" })} onOpenProject={onOpenProject} onBook={(id) => setView({ kind: "book", id })} />}
      {view.kind === "book" && <BookBuilder key={view.id} id={view.id} store={store} save={save} say={say} onOpenProject={onOpenProject} onEntry={(id) => setView({ kind: "entry", id })} />}
      {view.kind === "media" && <MediaLibrary store={store} onEntry={(id) => setView({ kind: "entry", id })} />}
    </div>
  );
}

// ---------- Dashboard ----------

const unfinished = (e: MemorialEntry) => ["captured", "in-reflection", "still-unfolding", "ready-to-design"].includes(e.status);

function Dashboard({ store, onEntry, onBook, onCreate, onCreateBook, onMedia, save }: { store: RememberStore; onEntry: (id: string) => void; onBook: (id: string) => void; onCreate: (quick?: boolean) => void; onCreateBook: () => void; onMedia: () => void; save: (fn: () => void) => void }) {
  const entries = useStore(store, () => store.entries());
  const books = useStore(store, () => store.books());
  const [showArchived, setShowArchived] = useState(false);
  const open = entries.filter(unfinished);
  return (
    <main className="remember-home" data-testid="remember-home">
      <section className="card remember-hero">
        <h1>REMEMBER</h1>
        <p className="lead">What God has done → what I learned about Him → what I can trust Him for going forward.</p>
        <div className="card-actions">
          <button className="btn btn--primary" onClick={() => onCreate()} data-testid="create-memorial">Create a Memorial</button>
          <button className="btn" onClick={() => onCreate(true)} data-testid="quick-capture">Quick capture</button>
          <button className="btn" onClick={onCreateBook} data-testid="create-book">Create a Memorial Book</button>
          <button className="btn" onClick={onMedia} data-testid="media-library">Media Library</button>
        </div>
        <p className="hint">Coming in later phases (not built yet): Blank Victory Journal, Seasonal or Annual Reflection Book, FORTIFIED Journal, Encourage Yourself, the full page template library and saved design presets.</p>
      </section>

      <section className="card" aria-labelledby="h-unfinished">
        <h2 id="h-unfinished">Unfinished entries</h2>
        {open.length ? <EntryList entries={open} onEntry={onEntry} /> : <p className="hint">Nothing waiting. Quick captures and entries still in reflection show here.</p>}
      </section>

      <section className="card" aria-labelledby="h-books">
        <h2 id="h-books">My books and volumes</h2>
        <div className="remember-books" data-testid="book-list">
          {books.filter((b) => showArchived || !b.archived).map((b) => (
            <div key={b.id} className="remember-book" data-book={b.id}>
              <button type="button" className="remember-book__cover" onClick={() => onBook(b.id)} aria-label={`Open ${b.title}`}>
                <BookCover book={b} entries={entries} />
              </button>
              <strong>{b.title}</strong>
              <span className="hint">{b.entries.length} memorial{b.entries.length === 1 ? "" : "s"}{b.archived ? " · archived" : ""}</span>
              <div className="row">
                <button className="btn btn--ghost" onClick={() => save(() => store.saveBook({ ...b, id: newId("book"), title: `${b.title} (copy)`, createdAt: now(), updatedAt: now(), projectId: undefined }))}>Duplicate</button>
                <button className="btn btn--ghost" onClick={() => save(() => store.saveBook({ ...b, archived: !b.archived, updatedAt: now() }))}>{b.archived ? "Unarchive" : "Archive"}</button>
              </div>
            </div>
          ))}
          {!books.length && <p className="hint">No books yet. Create a Memorial Book, then add memorials to it.</p>}
        </div>
        {books.some((b) => b.archived) && <label className="check"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived volumes</label>}
      </section>

      <section className="card" aria-labelledby="h-entries">
        <h2 id="h-entries">My memorial entries (recently edited first)</h2>
        {entries.length ? <EntryList entries={entries} onEntry={onEntry} /> : <p className="hint">Create your first memorial: type, paste, upload a document or record yourself telling the story.</p>}
      </section>
    </main>
  );
}

function EntryList({ entries, onEntry }: { entries: MemorialEntry[]; onEntry: (id: string) => void }) {
  return (
    <ul className="remember-entries">
      {entries.map((e) => (
        <li key={e.id} data-entry={e.id}>
          <button type="button" className="btn btn--ghost" onClick={() => onEntry(e.id)}>{entryTitle(e)}</button>
          <span className="hint">{[eventDate(e), STATUSES.find((s) => s.id === e.status)?.label, new Date(e.updatedAt).toLocaleDateString()].filter(Boolean).join(" · ")}</span>
        </li>
      ))}
    </ul>
  );
}

function BookCover({ book, entries }: { book: MemorialBook; entries: MemorialEntry[] }) {
  const doc = useMemo(() => resolveDocument(assembleBook({ ...book, titlePage: true }, entries)), [book, entries]);
  return <PageThumb doc={doc} index={0} heightPx={150} />;
}

function MediaLibrary({ store, onEntry }: { store: RememberStore; onEntry: (id: string) => void }) {
  const entries = useStore(store, () => store.entries());
  const all = entries.flatMap((e) => e.media.map((m) => ({ e, m })));
  return (
    <main className="card" data-testid="media-page">
      <h2>Media library</h2>
      <p className="hint">Every picture added to a memorial on this device. Originals are kept exactly as uploaded.</p>
      <div className="remember-media-grid">
        {all.map(({ e, m }) => (
          <button key={`${e.id}-${m.id}`} type="button" className="remember-media" onClick={() => onEntry(e.id)}>
            <Thumb id={m.rotatedAssetId ?? m.assetId} alt={m.name} />
            <span className="hint">{m.caption || m.name} · {entryTitle(e)}</span>
          </button>
        ))}
        {!all.length && <p className="hint">No pictures yet.</p>}
      </div>
    </main>
  );
}

function Thumb({ id, alt, size = 96 }: { id: string; alt: string; size?: number }) {
  const u = useArtworkUrl(id);
  return u.url ? <img src={u.url} alt={alt} style={{ width: size, height: size, objectFit: "cover", borderRadius: 6 }} /> : <span className="remember-thumb-missing" style={{ width: size, height: size }}>{u.missing ? "Not on this device" : "…"}</span>;
}

// ---------- Memorial wizard ----------

function EntryWizard({ id, store, save, say, onDone, onOpenProject, onBook }: { id: string; store: RememberStore; save: (fn: () => void) => void; say: (m: string) => void; onDone: () => void; onOpenProject: Props["onOpenProject"]; onBook: (id: string) => void }) {
  const [entry, setEntry] = useState<MemorialEntry>(() => store.entry(id) ?? newEntry({ id }));
  // Open here: a sync never replaces it underneath the person editing it (it catches up after).
  useEffect(() => holdItem("remember-entry", id), [id]);
  // Saved as you go: every change is written right away.
  const update = (patch: Partial<MemorialEntry> | ((e: MemorialEntry) => MemorialEntry)) => {
    setEntry((e) => {
      const next = { ...(typeof patch === "function" ? patch(e) : { ...e, ...patch }), updatedAt: now() };
      save(() => store.saveEntry(next));
      return next;
    });
  };
  const go = (step: number) => update({ step: Math.max(0, Math.min(STEPS.length - 1, step)) });
  const step = entry.step;
  return (
    <main className="remember-wizard" data-testid="memorial-wizard">
      <nav className="steps" aria-label="Memorial steps">
        {STEPS.map((s, i) => (
          <button key={s} type="button" className={`steps__dot${i === step ? " is-current" : ""}`} aria-current={i === step ? "step" : undefined} onClick={() => go(i)} data-step={i}>{i + 1}. {s}</button>
        ))}
      </nav>
      <section className="card">
        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            <span>Title</span>
            <input value={entry.title} placeholder={entryTitle(entry)} onChange={(e) => update({ title: e.target.value })} aria-label="Memorial title" data-testid="entry-title" />
          </label>
          <label className="field">
            <span>Status</span>
            <select value={entry.status} onChange={(e) => update({ status: e.target.value as MemorialEntry["status"] })} aria-label="Status">
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>
        {step === 0 && <CaptureStep entry={entry} update={update} say={say} onQuickSave={() => { update({ status: "captured" }); say("Saved. Finish it later from Unfinished entries."); onDone(); }} />}
        {step === 1 && <UnderstandStep entry={entry} update={update} say={say} />}
        {step === 2 && <StyleStep entry={entry} update={update} say={say} />}
        {step === 3 && <CategoryStep entry={entry} update={update} />}
        {step === 4 && <MediaStep entry={entry} update={update} say={say} />}
        {step === 5 && <LayoutStep entry={entry} update={update} />}
        {step === 6 && <CustomizeStep entry={entry} update={update} onOpen={() => onOpenProject(singlePage(entry), {})} />}
        {step === 7 && <SaveStep entry={entry} store={store} update={update} save={save} onOpenProject={onOpenProject} onBook={onBook} />}
      </section>
      <div className="row steps-footer">
        <button className="btn" disabled={step === 0} onClick={() => go(step - 1)}>‹ Back</button>
        <span className="spacer" />
        {step < STEPS.length - 1 && <button className="btn btn--primary" onClick={() => go(step + 1)} data-testid="next-step">Next: {STEPS[step + 1]} ›</button>}
      </div>
    </main>
  );
}

/** One memorial as a page of its own (the editor and the single-page export). */
const singlePage = (e: MemorialEntry) => assembleBook({ ...newBook({ id: `single-${e.id}`, title: entryTitle(e) }), titlePage: false, entries: [e.id] }, [e]);

async function sha256(blob: Blob): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Upd = (patch: Partial<MemorialEntry> | ((e: MemorialEntry) => MemorialEntry)) => void;

function CaptureStep({ entry, update, say, onQuickSave }: { entry: MemorialEntry; update: Upd; say: (m: string) => void; onQuickSave: () => void }) {
  const [draft, setDraft] = useState("");
  const add = (src: Omit<CaptureSource, "id" | "addedAt">) => update((e) => ({ ...e, sources: [...e.sources, { ...src, id: newId("src"), addedAt: now() }] }));
  const docRef = useRef<HTMLInputElement>(null), audioRef = useRef<HTMLInputElement>(null);
  return (
    <div data-testid="capture-step">
      <h2>1. Capture the experience</h2>
      <p className="hint">Tell the whole story in your own way: no questions to answer first. Everything you add is kept exactly as it came in.</p>
      <label className="field">
        <span>Type or paste your testimony, journal entry or transcript</span>
        <textarea rows={8} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Your words" data-testid="capture-text" />
      </label>
      <div className="row">
        <button className="btn btn--primary" disabled={!draft.trim()} onClick={() => { add({ kind: "typed", text: draft }); setDraft(""); }} data-testid="add-words">Add these words</button>
        <button className="btn" onClick={() => docRef.current?.click()}>Upload a document (Word, PDF, text)</button>
        <input ref={docRef} type="file" hidden accept={UPLOAD_ACCEPT} data-testid="capture-doc" onChange={async (ev) => {
          const f = ev.target.files?.[0];
          ev.target.value = "";
          if (!f) return;
          try {
            const d = await extractDocumentText(f);
            add({ kind: "document", name: f.name, text: d.text });
            say(`Added the words of “${f.name}”.${d.notes.length ? ` ${d.notes.join(" ")}` : ""}`);
          } catch (err) {
            say(err instanceof Error ? err.message : "That document couldn't be read.");
          }
        }} />
        <button className="btn" onClick={() => audioRef.current?.click()}>Upload a recording</button>
        <input ref={audioRef} type="file" hidden accept="audio/*" data-testid="capture-audio" onChange={async (ev) => {
          const f = ev.target.files?.[0];
          ev.target.value = "";
          if (!f) return;
          const aid = await sha256(f);
          await putArtworkFile(aid, f);
          add({ kind: "audio-upload", name: f.name, text: "", audioId: aid, audioMime: f.type || "audio/mpeg" });
          say("Recording kept. Add its transcript below (paste it, or upload it as a document).");
        }} />
      </div>
      <Recorder onDone={(blob, transcript) => {
        void sha256(blob).then(async (aid) => {
          await putArtworkFile(aid, blob);
          add({ kind: "recording", name: `Recording ${new Date().toLocaleString()}`, text: transcript, audioId: aid, audioMime: blob.type || "audio/webm" });
          say(transcript ? "Recording and its transcript kept." : "Recording kept. This browser couldn't transcribe it: add the transcript below.");
        });
      }} />
      <h3>What you've captured</h3>
      {!entry.sources.length && <p className="hint">Nothing yet.</p>}
      <ol className="remember-sources" data-testid="sources">
        {entry.sources.map((s) => (
          <li key={s.id} data-source={s.kind}>
            <strong>{s.kind === "recording" ? "Recording" : s.kind === "audio-upload" ? "Uploaded recording" : s.kind === "document" ? "Document" : "Words"}</strong>
            {s.name && <span className="hint"> · {s.name}</span>}
            <span className="hint"> · {new Date(s.addedAt).toLocaleString()}</span>
            {s.audioId && <AudioPlayer id={s.audioId} />}
            {s.text ? <blockquote className="remember-original">{s.text}</blockquote> : s.audioId ? <TranscriptAdder onAdd={(t) => update((e) => ({ ...e, sources: e.sources.map((x) => (x.id === s.id ? { ...x, text: t, kind: x.kind } : x)) }))} /> : null}
          </li>
        ))}
      </ol>
      <div className="row">
        <button className="btn" disabled={!entry.sources.length} onClick={onQuickSave} data-testid="quick-save">Save for later (quick capture)</button>
      </div>
    </div>
  );
}

function AudioPlayer({ id }: { id: string }) {
  const u = useArtworkUrl(id);
  return u.url ? <audio controls src={u.url} style={{ display: "block", margin: "6px 0" }} /> : <span className="hint"> · original recording kept{u.missing ? " (not on this device)" : ""}</span>;
}

function TranscriptAdder({ onAdd }: { onAdd: (t: string) => void }) {
  const [t, setT] = useState("");
  return (
    <div className="row">
      <textarea rows={3} value={t} onChange={(e) => setT(e.target.value)} placeholder="Paste the transcript of this recording" aria-label="Transcript" />
      <button className="btn" disabled={!t.trim()} onClick={() => onAdd(t)}>Add transcript</button>
    </div>
  );
}

type SpeechRec = { continuous: boolean; interimResults: boolean; lang: string; onresult: (e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void; onerror: () => void; start: () => void; stop: () => void };
/** Records with the microphone (the original audio is kept) and, where the browser can, writes down the words as you speak. */
function Recorder({ onDone }: { onDone: (blob: Blob, transcript: string) => void }) {
  const [state, setState] = useState<"idle" | "recording" | "unavailable">(() => (typeof MediaRecorder === "undefined" || !navigator.mediaDevices ? "unavailable" : "idle"));
  const [live, setLive] = useState("");
  const rec = useRef<{ mr: MediaRecorder; chunks: Blob[]; sr: SpeechRec | null; text: string } | null>(null);
  const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const r = { mr, chunks: [] as Blob[], sr: SR ? new SR() : null, text: "" };
      mr.ondataavailable = (e) => e.data.size && r.chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        onDone(new Blob(r.chunks, { type: mr.mimeType || "audio/webm" }), r.text.trim());
        setLive("");
      };
      if (r.sr) {
        r.sr.continuous = true;
        r.sr.interimResults = true;
        r.sr.lang = "en-US";
        r.sr.onresult = (e) => {
          let interim = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const res = e.results[i];
            if (res.isFinal) r.text += `${res[0].transcript.trim()} `;
            else interim += res[0].transcript;
          }
          setLive(`${r.text}${interim}`);
        };
        r.sr.onerror = () => {};
        r.sr.start();
      }
      mr.start();
      rec.current = r;
      setState("recording");
    } catch {
      setState("unavailable");
    }
  };
  const stop = () => {
    rec.current?.sr?.stop();
    rec.current?.mr.stop();
    rec.current = null;
    setState("idle");
  };
  if (state === "unavailable") return <p className="hint">Recording isn't available in this browser (or the microphone was blocked). Upload a recording instead.</p>;
  return (
    <div className="remember-recorder" data-testid="recorder">
      {state === "idle" ? <button className="btn" onClick={() => void start()}>● Record</button> : <button className="btn btn--primary" onClick={stop}>■ Stop and keep the recording</button>}
      <span className="hint">{SR ? " Your words are written down as you speak (Chrome / Edge); the original recording is kept either way." : " This browser keeps the recording; add the transcript afterwards."}</span>
      {live && <p className="remember-live">{live}</p>}
    </div>
  );
}

const ORIGIN_LABEL: Record<FieldOrigin, string> = { mine: "My words", suggested: "Suggestion", unclear: "Unclear" };

function copyAndOpen(prompt: string, say: (m: string) => void) {
  navigator.clipboard?.writeText(prompt).catch(() => {});
  const r = launchChatGpt(prompt, (url, target) => window.open(url, target));
  say(r === "launched" ? "ChatGPT opened with the prompt (also copied). Paste its whole answer back here." : "The prompt is copied: open ChatGPT, paste it, then paste the answer back here.");
}

function UnderstandStep({ entry, update, say }: { entry: MemorialEntry; update: Upd; say: (m: string) => void }) {
  const text = originalText(entry);
  const [answer, setAnswer] = useState("");
  const read = () => {
    const r = localReading(text);
    update((e) => ({ ...e, fields: { ...r.fields, ...e.fields }, scriptures: mergeScriptures(e.scriptures, r.scriptures), categories: e.categories.length ? e.categories : [] }));
    say(`Read: ${Object.keys(r.fields).length} date${Object.keys(r.fields).length === 1 ? "" : "s"}, ${r.scriptures.length} scripture reference${r.scriptures.length === 1 ? "" : "s"} in your words. Suggested categories are in step 4.`);
  };
  const paste = () => {
    const o = parseOrganized(answer);
    const n = Object.keys(o.fields).length;
    if (!n && !o.scriptures.length) return say("No fields found in that answer. Paste ChatGPT's whole answer (lines like “Title [suggested]: …”).");
    update((e) => ({ ...e, fields: { ...e.fields, ...o.fields }, scriptures: mergeScriptures(e.scriptures, o.scriptures), suggestedCategories: o.categories }));
    setAnswer("");
    say(`${n} field${n === 1 ? "" : "s"} filled. Check each one: suggestions are marked.`);
  };
  return (
    <div data-testid="understand-step">
      <h2>2. Understand and organize</h2>
      {!text && <p className="notice notice--warn">Capture something first (step 1).</p>}
      <p className="hint">Nothing is invented. Every value is marked as your words, a suggestion, or unclear, and every field can be changed, removed or left empty.</p>
      <div className="row">
        <button className="btn" disabled={!text} onClick={read} data-testid="read-words">Read my words (dates, scriptures)</button>
        <button className="btn" disabled={!text} onClick={() => copyAndOpen(organizePrompt(text), say)} data-testid="ask-chatgpt">Ask ChatGPT to organize it</button>
      </div>
      <label className="field">
        <span>Paste ChatGPT's answer</span>
        <textarea rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="ChatGPT's answer" data-testid="organize-answer" />
      </label>
      <button className="btn" disabled={!answer.trim()} onClick={paste} data-testid="use-answer">Use this answer</button>
      <div className="remember-fields" data-testid="fields">
        {FIELDS.map((f) => {
          const v = entry.fields[f.id];
          return (
            <label key={f.id} className="field" data-field={f.id}>
              <span>{f.label}{v && <em className={`remember-origin remember-origin--${v.origin}`}> · {ORIGIN_LABEL[v.origin]}</em>}</span>
              <div className="row">
                <input value={v?.value ?? ""} onChange={(e) => update((x) => ({ ...x, fields: { ...x.fields, [f.id]: { value: e.target.value, origin: v?.origin === "mine" || !v ? "mine" : v.origin } } }))} aria-label={f.label} />
                {v && v.origin !== "mine" && <button className="btn btn--ghost" onClick={() => update((x) => ({ ...x, fields: { ...x.fields, [f.id]: { ...v, origin: "mine" } } }))}>Keep</button>}
                {v && <button className="btn btn--ghost" onClick={() => update((x) => { const fields = { ...x.fields }; delete fields[f.id]; return { ...x, fields }; })}>Remove</button>}
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}

const mergeScriptures = (a: MemorialEntry["scriptures"], b: MemorialEntry["scriptures"]) => [...a, ...b.filter((s) => !a.some((x) => x.ref === s.ref))];

function StyleStep({ entry, update, say }: { entry: MemorialEntry; update: Upd; say: (m: string) => void }) {
  const text = originalText(entry);
  const [ref, setRef] = useState("");
  return (
    <div data-testid="style-step">
      <h2>3. Writing style</h2>
      <div className="row" role="radiogroup" aria-label="Writing style">
        {WRITING_STYLES.map((s) => (
          <button key={s.id} type="button" className="btn" aria-pressed={entry.style === s.id} onClick={() => update({ style: s.id })} title={s.hint} data-style={s.id}>{s.label}</button>
        ))}
      </div>
      <p className="hint">{WRITING_STYLES.find((s) => s.id === entry.style)?.hint} Your original is always kept below, unchanged; a style you haven't filled in yet prints your original words.</p>
      {entry.style !== "original" && entry.style !== "structured" && (
        <>
          <div className="row"><button className="btn" disabled={!text} onClick={() => copyAndOpen(stylePrompt(entry.style as "light" | "polished", text), say)}>Ask ChatGPT for this version</button></div>
          <label className="field">
            <span>{WRITING_STYLES.find((s) => s.id === entry.style)?.label} (paste or write it; you can change every word)</span>
            <textarea rows={8} value={entry.versions[entry.style as "light" | "polished"] ?? ""} onChange={(e) => update((x) => ({ ...x, versions: { ...x.versions, [x.style]: e.target.value } }))} aria-label="Edited version" data-testid="style-version" />
          </label>
        </>
      )}
      {entry.style === "structured" && (
        <>
          <div className="row">
            <button className="btn" disabled={!text} onClick={() => copyAndOpen(stylePrompt("structured", text), say)}>Ask ChatGPT to sort it under headings</button>
            <button className="btn" onClick={() => update((x) => ({ ...x, structured: x.structured?.length ? x.structured : REFLECTION_HEADINGS.map((heading) => ({ heading, text: "" })) }))}>Use the reflection headings</button>
          </div>
          <StructuredPaste onPaste={(t) => update((x) => ({ ...x, structured: parseStructured(t) }))} />
          {(entry.structured ?? []).map((s, i) => (
            <label key={i} className="field">
              <input value={s.heading} onChange={(e) => update((x) => ({ ...x, structured: x.structured!.map((y, j) => (j === i ? { ...y, heading: e.target.value } : y)) }))} aria-label={`Heading ${i + 1}`} />
              <textarea rows={3} value={s.text} onChange={(e) => update((x) => ({ ...x, structured: x.structured!.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)) }))} aria-label={`Text under heading ${i + 1}`} />
            </label>
          ))}
        </>
      )}
      <details>
        <summary>My original words (kept as captured)</summary>
        <blockquote className="remember-original" data-testid="original-words">{text || "Nothing captured yet."}</blockquote>
      </details>
      <h3>Scriptures</h3>
      <p className="hint">Only approved scriptures print (references only). Suggestions show why they were suggested.</p>
      <ul className="remember-scriptures" data-testid="scriptures">
        {entry.scriptures.map((s, i) => (
          <li key={`${s.ref}-${i}`}>
            <label className="check"><input type="checkbox" checked={s.approved} onChange={(e) => update((x) => ({ ...x, scriptures: x.scriptures.map((y, j) => (j === i ? { ...y, approved: e.target.checked } : y)) }))} /> {s.ref}</label>
            <span className="hint"> · {ORIGIN_LABEL[s.origin]}{s.why ? ` · ${s.why}` : ""}</span>
            <button className="btn btn--ghost" onClick={() => update((x) => ({ ...x, scriptures: x.scriptures.filter((_, j) => j !== i) }))}>Remove</button>
          </li>
        ))}
      </ul>
      <div className="row">
        <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Add a reference, e.g. 1 Samuel 7:12" aria-label="Add a scripture reference" />
        <button className="btn" disabled={!ref.trim()} onClick={() => { update((x) => ({ ...x, scriptures: [...x.scriptures, { ref: ref.trim(), why: "Added by me.", origin: "mine", approved: true }] })); setRef(""); }}>Add</button>
      </div>
    </div>
  );
}

function StructuredPaste({ onPaste }: { onPaste: (t: string) => void }) {
  const [t, setT] = useState("");
  return (
    <div className="row">
      <textarea rows={3} value={t} onChange={(e) => setT(e.target.value)} placeholder="Paste ChatGPT's answer (headings in capitals)" aria-label="Structured answer" />
      <button className="btn" disabled={!t.trim()} onClick={() => { onPaste(t); setT(""); }}>Use it</button>
    </div>
  );
}

function CategoryStep({ entry, update }: { entry: MemorialEntry; update: Upd }) {
  const [custom, setCustom] = useState("");
  const suggested = useMemo(() => {
    const s = new Set([...localReading(originalText(entry)).categories, ...(entry.suggestedCategories ?? [])]);
    return [...s];
  }, [entry]);
  const toggle = (c: string) => update((x) => ({ ...x, categories: x.categories.includes(c) ? x.categories.filter((y) => y !== c) : [...x.categories, c] }));
  const all = [...new Set([...DEFAULT_CATEGORIES, ...entry.categories])];
  return (
    <div data-testid="category-step">
      <h2>4. Categories</h2>
      {suggested.length > 0 && <p className="hint">Suggested from your words (you decide): {suggested.join(", ")}.</p>}
      <div className="remember-chips" role="group" aria-label="Categories">
        {all.map((c) => (
          <button key={c} type="button" className={`btn${suggested.includes(c) ? " remember-chip--suggested" : ""}`} aria-pressed={entry.categories.includes(c)} onClick={() => toggle(c)} data-category={c}>{c}</button>
        ))}
      </div>
      <div className="row">
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Add your own category" aria-label="Custom category" />
        <button className="btn" disabled={!custom.trim()} onClick={() => { if (!entry.categories.includes(custom.trim())) toggle(custom.trim()); setCustom(""); }}>Add</button>
      </div>
      <label className="check"><input type="checkbox" checked={entry.showCategories} onChange={(e) => update({ showCategories: e.target.checked })} /> Print the categories under the title</label>
    </div>
  );
}

async function rotatedCopy(id: string, blob: Blob, turns: number): Promise<{ id: string; w: number; h: number } | null> {
  const img = await createImageBitmap(blob).catch(() => null);
  if (!img) return null;
  const c = document.createElement("canvas");
  const swap = turns % 2 === 1;
  c.width = swap ? img.height : img.width;
  c.height = swap ? img.width : img.height;
  const x = c.getContext("2d")!;
  x.translate(c.width / 2, c.height / 2);
  x.rotate((turns * Math.PI) / 2);
  x.drawImage(img, -img.width / 2, -img.height / 2);
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.95));
  if (!out) return null;
  const r = await importArtwork(Object.assign(out, { name: `rotated-${id}.jpg` }));
  return r.ok ? { id: r.asset.id, w: r.asset.widthPx, h: r.asset.heightPx } : null;
}

function MediaStep({ entry, update, say }: { entry: MemorialEntry; update: Upd; say: (m: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const add = async (files: FileList | File[]) => {
    for (const f of [...files]) {
      const r = await importArtwork(f);
      if (!r.ok) {
        say(`${f.name}: ${r.error}`);
        continue;
      }
      const m: MemorialMedia = { id: newId("pic"), assetId: r.asset.id, name: r.asset.name, mime: r.asset.mime, w: r.asset.widthPx, h: r.asset.heightPx, caption: "", kind: "photo", fit: "fill", crop: { x: 0.5, y: 0.5, zoom: 1 } };
      update((e) => ({ ...e, media: [...e.media, m] }));
    }
  };
  const set = (i: number, patch: Partial<MemorialMedia>) => update((e) => ({ ...e, media: e.media.map((m, j) => (j === i ? { ...m, ...patch } : m)) }));
  const move = (i: number, d: number) => update((e) => { const media = [...e.media]; const [m] = media.splice(i, 1); media.splice(Math.max(0, Math.min(media.length, i + d)), 0, m); return { ...e, media }; });
  const max = layoutInfo(entry.layout).photos[1];
  return (
    <div data-testid="media-step">
      <h2>5. Visual reminders</h2>
      <p className="hint">Photos, screenshots, certificates, flyers, book covers, letters… A picture of a place or object can stand for a memory. Pictures are optional, and originals are kept exactly as uploaded.</p>
      <div className={`remember-drop${over ? " is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}>
        <button className="btn btn--primary" onClick={() => input.current?.click()}>Add pictures</button>
        <span className="hint"> or drop them here (PNG, JPG, WebP)</span>
        <input ref={input} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" data-testid="media-upload" onChange={(e) => { if (e.target.files) void add(e.target.files); e.target.value = ""; }} />
      </div>
      {entry.media.length > max && <p className="notice notice--warn">The {layoutInfo(entry.layout).name} layout shows {max} picture{max === 1 ? "" : "s"}; the others are kept but not printed. Choose a collage layout in step 6 to show more.</p>}
      <ol className="remember-media-list" data-testid="media-list">
        {entry.media.map((m, i) => (
          <li key={m.id} data-media={i}>
            <Thumb id={m.rotatedAssetId ?? m.assetId} alt={m.name} />
            <div className="remember-media-controls">
              <input value={m.caption} onChange={(e) => set(i, { caption: e.target.value })} placeholder="Caption (optional)" aria-label={`Caption ${i + 1}`} />
              <div className="row">
                <select value={m.kind} onChange={(e) => set(i, { kind: e.target.value as MemorialMedia["kind"] })} aria-label={`Kind ${i + 1}`}>
                  {["photo", "screenshot", "document", "certificate", "receipt", "flyer", "book-cover", "artwork", "other"].map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
                <select value={m.fit} onChange={(e) => set(i, { fit: e.target.value as MemorialMedia["fit"] })} aria-label={`Fit ${i + 1}`}>
                  <option value="fill">Fill the frame (crop)</option>
                  <option value="fit">Show the whole picture</option>
                </select>
                <button className="btn btn--ghost" onClick={async () => {
                  const turns = (((m.rotation ?? 0) / 90 + 1) % 4) as 0 | 1 | 2 | 3;
                  if (!turns) return set(i, { rotation: 0, rotatedAssetId: undefined });
                  const { getArtworkFile } = await import("../../engines/artwork/store");
                  const blob = await getArtworkFile(m.assetId);
                  const r = blob ? await rotatedCopy(m.assetId, blob, turns) : null;
                  if (r) set(i, { rotation: (turns * 90) as MemorialMedia["rotation"], rotatedAssetId: r.id });
                  else say("That picture couldn't be rotated in this browser.");
                }}>Rotate</button>
                <button className="btn btn--ghost" disabled={i === 0} onClick={() => move(i, -1)}>Up</button>
                <button className="btn btn--ghost" disabled={i === entry.media.length - 1} onClick={() => move(i, 1)}>Down</button>
                <button className="btn btn--ghost" onClick={() => update((e) => ({ ...e, media: e.media.filter((_, j) => j !== i) }))}>Remove</button>
              </div>
              {m.fit === "fill" && (
                <div className="row">
                  <label className="field"><span>Zoom</span><input type="range" min={1} max={3} step={0.05} value={m.crop.zoom} onChange={(e) => set(i, { crop: { ...m.crop, zoom: Number(e.target.value) } })} /></label>
                  <label className="field"><span>Left / right</span><input type="range" min={0} max={1} step={0.01} value={m.crop.x} onChange={(e) => set(i, { crop: { ...m.crop, x: Number(e.target.value) } })} /></label>
                  <label className="field"><span>Up / down</span><input type="range" min={0} max={1} step={0.01} value={m.crop.y} onChange={(e) => set(i, { crop: { ...m.crop, y: Number(e.target.value) } })} /></label>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function LayoutPreview({ entry, layout, height }: { entry: MemorialEntry; layout: MemorialLayoutId; height: number }) {
  const doc = useMemo(() => resolveDocument(singlePage({ ...entry, layout })), [entry, layout]);
  return <PageThumb doc={doc} index={0} heightPx={height} />;
}

function LayoutStep({ entry, update }: { entry: MemorialEntry; update: Upd }) {
  const [all, setAll] = useState(false);
  const rec = recommendLayouts(entry);
  const shown = all ? MEMORIAL_LAYOUTS.map((l) => l.id) : rec.slice(0, 3);
  return (
    <div data-testid="layout-step">
      <h2>6. Layout</h2>
      <p className="hint">Recommended from your {entry.media.length} picture{entry.media.length === 1 ? "" : "s"}, the length of your story and its categories. These are your real pages.</p>
      <div className="remember-layouts">
        {shown.map((id) => (
          <button key={id} type="button" className="remember-layout" aria-pressed={entry.layout === id} onClick={() => update({ layout: id, status: entry.status === "captured" ? "ready-to-design" : entry.status })} data-layout={id}>
            <LayoutPreview entry={entry} layout={id} height={220} />
            <strong>{layoutInfo(id).name}</strong>
            <span className="hint">{layoutInfo(id).hint}</span>
          </button>
        ))}
      </div>
      <button className="btn btn--ghost" onClick={() => setAll((v) => !v)} data-testid="browse-layouts">{all ? "Show the recommended layouts" : `Browse all ${MEMORIAL_LAYOUTS.length} layouts`}</button>
    </div>
  );
}

function CustomizeStep({ entry, update, onOpen }: { entry: MemorialEntry; update: Upd; onOpen: () => void }) {
  return (
    <div data-testid="customize-step">
      <h2>7. Customize the design</h2>
      <div className="remember-customize">
        <LayoutPreview entry={entry} layout={entry.layout} height={420} />
        <div>
          <label className="check"><input type="checkbox" checked={entry.showDate} onChange={(e) => update({ showDate: e.target.checked })} /> Print the date ({eventDate(entry) || "add it in step 2"})</label>
          <label className="check"><input type="checkbox" checked={entry.showCategories} onChange={(e) => update({ showCategories: e.target.checked })} /> Print the categories</label>
          {entry.layout === "god-spoke-it" && (
            <label className="field"><span>Prophetic reflection (set apart on the page)</span><textarea rows={4} value={entry.reflection ?? ""} onChange={(e) => update({ reflection: e.target.value })} aria-label="Prophetic reflection" /></label>
          )}
          <p className="hint">Long stories continue on more pages at full size (never shrunk). For fonts, colors, margins, text boxes, stickers, backgrounds, undo and redo, open the page in the Product Studio editor.</p>
          <button className="btn btn--primary" onClick={onOpen} data-testid="open-editor">Open in the page editor</button>
          <p className="hint">Changes made in the editor stay with that page project. Changing the memorial here and opening it again starts from the memorial.</p>
        </div>
      </div>
    </div>
  );
}

function SaveStep({ entry, store, update, save, onOpenProject, onBook }: { entry: MemorialEntry; store: RememberStore; update: Upd; save: (fn: () => void) => void; onOpenProject: Props["onOpenProject"]; onBook: (id: string) => void }) {
  const books = useStore(store, () => store.books());
  const [title, setTitle] = useState("");
  const toggle = (b: MemorialBook) => save(() => store.saveBook({ ...b, entries: b.entries.includes(entry.id) ? b.entries.filter((x) => x !== entry.id) : [...b.entries, entry.id], updatedAt: now() }));
  return (
    <div data-testid="save-step">
      <h2>8. Save or export</h2>
      <div className="row">
        <button className="btn btn--primary" onClick={() => update({ status: "memorialized" })} data-testid="save-memorial">Save this memorial</button>
        <button className="btn" onClick={() => onOpenProject(singlePage(entry), { export: true })} data-testid="export-page">Export this page (PDF / PNG)</button>
      </div>
      <h3>Add it to books</h3>
      <p className="hint">The same memorial can be in several books; it isn't copied, so a change shows in every book.</p>
      <ul className="remember-book-picks" data-testid="book-picks">
        {books.map((b) => (
          <li key={b.id}>
            <label className="check"><input type="checkbox" checked={b.entries.includes(entry.id)} onChange={() => toggle(b)} aria-label={`In ${b.title}`} /> {b.title}</label>
            <button className="btn btn--ghost" onClick={() => onBook(b.id)}>Open book</button>
          </li>
        ))}
      </ul>
      <div className="row">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New book title, e.g. Building Dove Expressions" aria-label="New book title" />
        <button className="btn" disabled={!title.trim()} onClick={() => { const b = newBook({ title: title.trim(), entries: [entry.id] }); save(() => store.saveBook(b)); setTitle(""); }} data-testid="new-book-with">Create a book with this memorial</button>
      </div>
    </div>
  );
}

// ---------- Book builder ----------

function BookBuilder({ id, store, save, say, onOpenProject, onEntry }: { id: string; store: RememberStore; save: (fn: () => void) => void; say: (m: string) => void; onOpenProject: Props["onOpenProject"]; onEntry: (id: string) => void }) {
  const book = useStore(store, () => store.book(id));
  const entries = useStore(store, () => store.entries());
  const doc = useMemo(() => (book ? resolveDocument(assembleBook(book, entries)) : null), [book, entries]);
  if (!book || !doc) return <main className="card"><p>This book was removed.</p></main>;
  const set = (patch: Partial<MemorialBook>) => save(() => store.saveBook({ ...book, ...patch, updatedAt: now() }));
  const inBook = book.entries.map((x) => entries.find((e) => e.id === x)).filter((e): e is MemorialEntry => !!e);
  const notIn = entries.filter((e) => !book.entries.includes(e.id));
  const move = (i: number, d: number) => { const list = [...book.entries]; const [x] = list.splice(i, 1); list.splice(Math.max(0, Math.min(list.length, i + d)), 0, x); set({ entries: list }); };
  const pages = doc.recipe.pages.length;
  const open = (exp: boolean) => {
    const p = assembleBook(book, entries, book.projectId);
    if (!book.projectId) set({ projectId: p.id });
    onOpenProject(p, { export: exp });
  };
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
          <label className="field"><span>Design</span><select value={book.preset} onChange={(e) => set({ preset: e.target.value as MemorialBook["preset"] })} aria-label="Book design">{BOOK_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <label className="check"><input type="checkbox" checked={book.titlePage} onChange={(e) => set({ titlePage: e.target.checked })} /> Title page</label>
        </div>
        <p className="hint" data-testid="book-count">{pages} page{pages === 1 ? "" : "s"} · {Math.ceil(pages / 2)} double-sided sheet{Math.ceil(pages / 2) === 1 ? "" : "s"}</p>
        <div className="row">
          <button className="btn btn--primary" disabled={!inBook.length} onClick={() => open(false)} data-testid="book-editor">Open the book in the page editor</button>
          <button className="btn" disabled={!inBook.length} onClick={() => open(true)} data-testid="book-export">Export the book (PDF / PNG / selected pages)</button>
          <button className="btn btn--ghost" onClick={() => { if (window.confirm(`Delete the book “${book.title}”? Its memorials are kept.`)) { store.removeBook(book.id); say("Book deleted. Its memorials are kept."); } }}>Delete book</button>
        </div>
      </section>
      <section className="card">
        <h2>Memorials in this book</h2>
        <ol className="remember-book-entries" data-testid="book-entries">
          {inBook.map((e, i) => (
            <li key={e.id} data-entry={e.id}>
              <button className="btn btn--ghost" onClick={() => onEntry(e.id)}>{entryTitle(e)}</button>
              <span className="hint">{layoutInfo(e.layout).name} · {printedMedia(e).length} picture{printedMedia(e).length === 1 ? "" : "s"} · {storyText(e).split(/\s+/).filter(Boolean).length} words</span>
              <button className="btn btn--ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${entryTitle(e)} up`}>Up</button>
              <button className="btn btn--ghost" disabled={i === inBook.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${entryTitle(e)} down`}>Down</button>
              <button className="btn btn--ghost" onClick={() => set({ entries: book.entries.filter((x) => x !== e.id) })}>Remove from book</button>
            </li>
          ))}
        </ol>
        {notIn.length > 0 && (
          <label className="field">
            <span>Add a memorial</span>
            <select value="" onChange={(e) => e.target.value && set({ entries: [...book.entries, e.target.value] })} aria-label="Add a memorial" data-testid="add-to-book">
              <option value="">Choose…</option>
              {notIn.map((e) => <option key={e.id} value={e.id}>{entryTitle(e)}</option>)}
            </select>
          </label>
        )}
      </section>
      <section className="card">
        <h2>Pages</h2>
        <div className="remember-pages" data-testid="book-pages">
          {doc.recipe.pages.map((p, i) => (
            <figure key={p.key} data-page={i + 1}>
              <PageThumb doc={doc} index={i} heightPx={180} />
              <figcaption className="hint">{i + 1}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}
