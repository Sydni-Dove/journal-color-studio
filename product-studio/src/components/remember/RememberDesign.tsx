/**
 * REMEMBER design panels (refinement §2–5, §8–9, §12.8):
 *
 *   DesignPanel       the page's style (10), layout variation, editorial elements (drop cap, pull quote, scripture
 *                     callout, milestone, statement, frames, tape, botanicals, texture, handwritten captions),
 *                     continuation pages, and "Reset page design to template".
 *   PageDesigner      move / resize / hide / layer any element of the page, add text boxes and decorations. Saved with
 *                     the memorial (its design), apart from its words; kept through every rebuild.
 *   PropheticPanel    a Prophetic Milestone: its template, the word / interpretation / report / reflection kept apart,
 *                     fulfillment as I understand it (never decided by the studio), recipient privacy.
 *   CollectionsPanel  FOR / IN / THROUGH (optional filters).
 *   UpdatesPanel      dated updates (the original stays as it was) and related entries.
 */
import { useState } from "react";
import {
  approvedScriptures, COLLECTIONS, entryTitle, FULFILLMENT, newId, PROPHETIC_FIELDS, PROPHETIC_KINDS, storyText, suggestedCollections,
  type CollectionId, type DesignStyleId, type ElementOverride, type EntryDesign, type FrameStyle, type MemorialEntry, type PageElement, type PropheticRecord,
} from "../../engines/remember/model";
import { DESIGN_STYLES, LAYOUT_VARIANTS, variantOf } from "../../engines/remember/styles";
import { printedMedia } from "../../engines/remember/assemble";

type Upd = (patch: Partial<MemorialEntry> | ((e: MemorialEntry) => MemorialEntry)) => void;
const now = () => new Date().toISOString();

const setDesign = (update: Upd, patch: Partial<EntryDesign> | ((d: EntryDesign) => EntryDesign)) =>
  update((e) => ({ ...e, design: typeof patch === "function" ? patch(e.design ?? {}) : { ...(e.design ?? {}), ...patch } }));

/** A three-way toggle: the style's choice, on, or off. */
function Tri({ label, value, onChange }: { label: string; value: boolean | undefined; onChange: (v: boolean | undefined) => void }) {
  return (
    <label className="field remember-tri">
      <span>{label}</span>
      <select value={value === undefined ? "" : value ? "on" : "off"} onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value === "on")} aria-label={label}>
        <option value="">As the style has it</option>
        <option value="on">On</option>
        <option value="off">Off</option>
      </select>
    </label>
  );
}

export function StylePicker({ value, onChange, allowInherit, label = "Design style" }: { value: DesignStyleId | undefined; onChange: (v: DesignStyleId | undefined) => void; allowInherit?: string; label?: string }) {
  const s = DESIGN_STYLES.find((x) => x.id === value);
  return (
    <div className="remember-style-picker">
      <label className="field">
        <span>{label}</span>
        <select value={value ?? ""} onChange={(e) => onChange((e.target.value || undefined) as DesignStyleId | undefined)} aria-label={label} data-testid="style-picker">
          {allowInherit && <option value="">{allowInherit}</option>}
          {DESIGN_STYLES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      {s && <p className="hint">{s.hint}</p>}
    </div>
  );
}

export function DesignPanel({ entry, update, inheritLabel }: { entry: MemorialEntry; update: Upd; inheritLabel?: string }) {
  const d = entry.design ?? {};
  const variants = LAYOUT_VARIANTS[entry.layout];
  const current = variantOf(entry.layout, d.variant, printedMedia(entry).length);
  const story = storyText(entry);
  const quoteOk = !d.pullQuote?.trim() || story.replace(/\s+/g, " ").includes(d.pullQuote.trim().replace(/\s+/g, " "));
  const scriptures = approvedScriptures(entry);
  return (
    <div className="remember-design" data-testid="design-panel">
      <StylePicker value={d.style} onChange={(style) => setDesign(update, { style })} allowInherit={inheritLabel} label="Page style" />
      <label className="field">
        <span>Layout variation</span>
        <select value={current} onChange={(e) => setDesign(update, { variant: e.target.value })} aria-label="Layout variation" data-testid="variant-picker">
          {variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
        </select>
      </label>
      <details open>
        <summary>Editorial elements (all optional)</summary>
        <div className="remember-grid2">
          <Tri label="Drop cap" value={d.dropCap} onChange={(dropCap) => setDesign(update, { dropCap })} />
          <label className="field">
            <span>Picture frames</span>
            <select value={d.frame ?? "style"} onChange={(e) => setDesign(update, { frame: e.target.value === "style" ? undefined : (e.target.value as FrameStyle) })} aria-label="Picture frames">
              <option value="style">As the style has it</option><option value="thin">Thin rule</option><option value="none">No frame</option>
              <option value="polaroid">Polaroid</option><option value="mat">Matted</option><option value="double">Double rule</option>
            </select>
          </label>
          <Tri label="Tape on pictures" value={d.tape} onChange={(tape) => setDesign(update, { tape })} />
          <Tri label="Botanical sprigs" value={d.botanical} onChange={(botanical) => setDesign(update, { botanical })} />
          <Tri label="Paper texture" value={d.texture} onChange={(texture) => setDesign(update, { texture })} />
          <Tri label="Handwritten captions" value={d.handwrittenCaptions} onChange={(handwrittenCaptions) => setDesign(update, { handwrittenCaptions })} />
          <label className="field">
            <span>Continuation pages</span>
            <select value={d.continuation ?? "running"} onChange={(e) => setDesign(update, { continuation: e.target.value as EntryDesign["continuation"] })} aria-label="Continuation pages">
              <option value="running">Running head</option><option value="columns">Two columns</option><option value="quiet">Quiet (an ornament only)</option>
            </select>
          </label>
        </div>
        <label className="field">
          <span>Pull quote — a line from your story, set large</span>
          <textarea rows={2} value={d.pullQuote ?? ""} onChange={(e) => setDesign(update, { pullQuote: e.target.value })} aria-label="Pull quote" data-testid="pull-quote" />
        </label>
        {!quoteOk && <p className="notice notice--warn">That line isn't word for word in your story. It will still print as you wrote it.</p>}
        <div className="remember-grid2">
          <label className="field">
            <span>Scripture callout</span>
            <select value={d.callout?.ref ?? ""} onChange={(e) => setDesign(update, { callout: e.target.value ? { ref: e.target.value, text: d.callout?.ref === e.target.value ? d.callout.text : "" } : undefined })} aria-label="Scripture callout">
              <option value="">None</option>
              {[...new Set([...scriptures.map((s) => s.ref), ...(d.callout?.ref ? [d.callout.ref] : [])])].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          {d.callout && (
            <label className="field">
              <span>Its words (as you want them printed)</span>
              <textarea rows={2} value={d.callout.text} onChange={(e) => setDesign(update, { callout: { ref: d.callout!.ref, text: e.target.value } })} aria-label="Callout words" />
            </label>
          )}
          <label className="field"><span>Large milestone (a year, a date, an amount)</span><input value={d.milestone ?? ""} onChange={(e) => setDesign(update, { milestone: e.target.value })} aria-label="Milestone" data-testid="milestone" /></label>
          <label className="field"><span>Highlighted statement</span><input value={d.statement ?? ""} onChange={(e) => setDesign(update, { statement: e.target.value })} aria-label="Statement" /></label>
        </div>
        {!scriptures.length && <p className="hint">Approve a scripture in step 2 to set it apart as a callout.</p>}
      </details>
      <PageDesigner entry={entry} update={update} />
      <div className="row">
        <button className="btn btn--ghost" onClick={() => { if (window.confirm("Put this page's design back to its template? The words, pictures and captions stay as they are.")) update((e) => ({ ...e, design: {} })); }} data-testid="reset-page-design">Reset page design to template</button>
      </div>
    </div>
  );
}

const ELEMENTS: { id: string; label: string }[] = [
  { id: "title", label: "Title" }, { id: "eyebrow", label: "Eyebrow line" }, { id: "meta", label: "Date line" }, { id: "milestone", label: "Milestone" },
  { id: "ornament", label: "Ornament" }, { id: "story", label: "Story (first page)" }, { id: "dropcap", label: "Drop cap" }, { id: "quote", label: "Pull quote" },
  { id: "callout", label: "Scripture callout" }, { id: "statement", label: "Statement" }, { id: "word", label: "Prophetic word" }, { id: "reflection", label: "Reflection" },
];
const ADDABLE: { kind: PageElement["kind"]; label: string; w: number; h: number }[] = [
  { kind: "text", label: "Text box", w: 3, h: 0.6 }, { kind: "quote", label: "Quote box", w: 3.2, h: 1 }, { kind: "sprig", label: "Botanical sprig", w: 1.4, h: 0.3 },
  { kind: "tape", label: "Tape", w: 1.1, h: 0.3 }, { kind: "rule", label: "Gold rule", w: 3, h: 0.05 }, { kind: "box", label: "Tinted box", w: 3, h: 1.5 }, { kind: "corner", label: "Corner ornament", w: 0.8, h: 0.8 },
];

export function PageDesigner({ entry, update }: { entry: MemorialEntry; update: Upd }) {
  const d = entry.design ?? {};
  const pics = printedMedia(entry).map((_, i) => ({ id: `photo-${i}`, label: `Picture ${i + 1}` }));
  const added = (d.elements ?? []).map((x, i) => ({ id: x.id, label: `${ADDABLE.find((a) => a.kind === x.kind)?.label ?? x.kind} ${i + 1}${x.text ? ` · ${x.text.slice(0, 18)}` : ""}` }));
  const [sel, setSel] = useState("title");
  const isAdded = (d.elements ?? []).some((x) => x.id === sel);
  const o: ElementOverride = d.overrides?.find((x) => x.id === sel) ?? { id: sel };
  const el = d.elements?.find((x) => x.id === sel);
  const setO = (patch: Partial<ElementOverride>) => setDesign(update, (dd) => {
    const list = (dd.overrides ?? []).filter((x) => x.id !== sel);
    const next = { ...o, ...patch };
    const empty = !next.dx && !next.dy && !next.dw && !next.dh && !next.hidden && !next.z;
    return { ...dd, overrides: empty ? list : [...list, next] };
  });
  const setEl = (patch: Partial<PageElement>) => setDesign(update, (dd) => ({ ...dd, elements: (dd.elements ?? []).map((x) => (x.id === sel ? { ...x, ...patch } : x)) }));
  const step = 0.1;
  const nudge = (dx: number, dy: number) => (isAdded ? setEl({ x: +(el!.x + dx).toFixed(2), y: +(el!.y + dy).toFixed(2) }) : setO({ dx: +((o.dx ?? 0) + dx).toFixed(2), dy: +((o.dy ?? 0) + dy).toFixed(2) }));
  const grow = (dw: number, dh: number) => (isAdded ? setEl({ w: Math.max(0.2, +(el!.w + dw).toFixed(2)), h: Math.max(0.05, +(el!.h + dh).toFixed(2)) }) : setO({ dw: +((o.dw ?? 0) + dw).toFixed(2), dh: +((o.dh ?? 0) + dh).toFixed(2) }));
  const z = isAdded ? el!.z ?? 0 : o.z ?? 0;
  const layer = (n: number) => (isAdded ? setEl({ z: n }) : setO({ z: n }));
  const add = (k: (typeof ADDABLE)[number]) => {
    const id = newId("el");
    setDesign(update, (dd) => ({ ...dd, elements: [...(dd.elements ?? []), { id, kind: k.kind, x: 1, y: 1, w: k.w, h: k.h, ...(k.kind === "text" || k.kind === "quote" ? { text: k.kind === "quote" ? "“…”" : "Your words", font: k.kind === "quote" ? "script" : "body", sizePt: k.kind === "quote" ? 18 : 11, align: "left", color: k.kind === "quote" ? "primary" : "text" } : {}), z: 5 }] }));
    setSel(id);
  };
  const changed = (d.overrides?.length ?? 0) + (d.elements?.length ?? 0);
  return (
    <details className="remember-designer" data-testid="page-designer">
      <summary>Page designer{changed ? ` · ${changed} change${changed === 1 ? "" : "s"}` : ""}</summary>
      <p className="hint">Move, resize, hide or layer anything on the page, and add text boxes and decorations. Saved with this memorial and kept when books are rebuilt. Sizes are in inches.</p>
      <div className="row">
        <label className="field">
          <span>Element</span>
          <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Element" data-testid="designer-element">
            <optgroup label="On the page">{[...ELEMENTS, ...pics].map((x) => <option key={x.id} value={x.id}>{x.label}{d.overrides?.some((y) => y.id === x.id) ? " •" : ""}</option>)}</optgroup>
            {added.length > 0 && <optgroup label="Added">{added.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>}
          </select>
        </label>
        <div className="remember-nudge" role="group" aria-label="Move">
          <button className="btn btn--ghost" onClick={() => nudge(0, -step)} aria-label="Move up">↑</button>
          <button className="btn btn--ghost" onClick={() => nudge(-step, 0)} aria-label="Move left">←</button>
          <button className="btn btn--ghost" onClick={() => nudge(step, 0)} aria-label="Move right" data-testid="nudge-right">→</button>
          <button className="btn btn--ghost" onClick={() => nudge(0, step)} aria-label="Move down">↓</button>
        </div>
        <div className="remember-nudge" role="group" aria-label="Size">
          <button className="btn btn--ghost" onClick={() => grow(-step, 0)} aria-label="Narrower">− W</button>
          <button className="btn btn--ghost" onClick={() => grow(step, 0)} aria-label="Wider">+ W</button>
          <button className="btn btn--ghost" onClick={() => grow(0, -step)} aria-label="Shorter">− H</button>
          <button className="btn btn--ghost" onClick={() => grow(0, step)} aria-label="Taller">+ H</button>
        </div>
        <div className="remember-nudge" role="group" aria-label="Layer">
          <button className="btn btn--ghost" onClick={() => layer(z - 1)} aria-label="Send backward">Back</button>
          <span className="hint">layer {z}</span>
          <button className="btn btn--ghost" onClick={() => layer(z + 1)} aria-label="Bring forward">Front</button>
        </div>
        {!isAdded && <label className="check"><input type="checkbox" checked={!!o.hidden} onChange={(e) => setO({ hidden: e.target.checked })} /> Hide</label>}
        {!isAdded && (o.dx || o.dy || o.dw || o.dh || o.hidden || o.z) ? <button className="btn btn--ghost" onClick={() => setDesign(update, (dd) => ({ ...dd, overrides: (dd.overrides ?? []).filter((x) => x.id !== sel) }))}>Put back</button> : null}
        {isAdded && <button className="btn btn--ghost" onClick={() => { setDesign(update, (dd) => ({ ...dd, elements: (dd.elements ?? []).filter((x) => x.id !== sel) })); setSel("title"); }}>Remove</button>}
      </div>
      {isAdded && el && (el.kind === "text" || el.kind === "quote") && (
        <div className="row">
          <label className="field" style={{ flex: 2 }}><span>Words</span><textarea rows={2} value={el.text ?? ""} onChange={(e) => setEl({ text: e.target.value })} aria-label="Text box words" /></label>
          <label className="field"><span>Type</span><select value={el.font ?? "body"} onChange={(e) => setEl({ font: e.target.value as PageElement["font"] })} aria-label="Text box type"><option value="body">Body</option><option value="heading">Heading</option><option value="script">Script</option><option value="caption">Caption</option></select></label>
          <label className="field"><span>Size (pt)</span><input type="number" min={6} max={72} value={el.sizePt ?? 11} onChange={(e) => setEl({ sizePt: Number(e.target.value) || 11 })} aria-label="Text box size" /></label>
          <label className="field"><span>Align</span><select value={el.align ?? "left"} onChange={(e) => setEl({ align: e.target.value as PageElement["align"] })} aria-label="Text box align"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
          <label className="field"><span>Color</span><select value={el.color ?? "text"} onChange={(e) => setEl({ color: e.target.value as PageElement["color"] })} aria-label="Text box color"><option value="text">Text</option><option value="primary">Primary</option><option value="accent">Accent</option><option value="mutedText">Muted</option></select></label>
        </div>
      )}
      <div className="row" role="group" aria-label="Add to the page">
        {ADDABLE.map((k) => <button key={k.kind} className="btn btn--ghost" onClick={() => add(k)} data-add={k.kind}>+ {k.label}</button>)}
      </div>
    </details>
  );
}

export function PropheticPanel({ entry, update }: { entry: MemorialEntry; update: Upd }) {
  const p = entry.prophetic;
  const set = (patch: Partial<PropheticRecord>) => update((e) => ({ ...e, prophetic: { ...(e.prophetic ?? { kind: "confirmed", fields: {}, fulfillment: "pending" }), ...patch } }));
  const setField = (id: string, v: string) => update((e) => ({ ...e, prophetic: { ...e.prophetic!, fields: { ...e.prophetic!.fields, [id]: v } } }));
  if (!p)
    return (
      <div className="remember-prophetic" data-testid="prophetic-panel">
        <h3>Prophetic Milestone (optional)</h3>
        <p className="hint">For a prophetic word, a confirmation or a time God used you. The original word, your interpretation, what was reported and your reflection are kept apart.</p>
        <button className="btn" onClick={() => set({})} data-testid="make-prophetic">Make this a Prophetic Milestone</button>
      </div>
    );
  const parts: { id: "word" | "interpretation" | "report" | "reflection"; label: string }[] = [
    { id: "word", label: "The word, as given" }, { id: "interpretation", label: "My interpretation at the time" },
    { id: "report", label: "What was reported afterward" }, { id: "reflection", label: "My reflection" },
  ];
  return (
    <div className="remember-prophetic" data-testid="prophetic-panel">
      <h3>Prophetic Milestone</h3>
      <div className="row">
        <label className="field"><span>Template</span><select value={p.kind} onChange={(e) => set({ kind: e.target.value as PropheticRecord["kind"] })} aria-label="Prophetic template">{PROPHETIC_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
        <label className="field">
          <span>Fulfillment, as I understand it</span>
          <select value={p.fulfillment} onChange={(e) => set({ fulfillment: e.target.value as PropheticRecord["fulfillment"] })} aria-label="Fulfillment">{FULFILLMENT.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
        </label>
      </div>
      <p className="hint">The studio never marks anything fulfilled: this is your own judgment, printed as yours. Every field is optional.</p>
      {parts.map((part) => (
        <fieldset key={part.id} className="remember-prophetic__part" data-part={part.id}>
          <legend>{part.label}</legend>
          {PROPHETIC_FIELDS.filter((f) => f.part === part.id).map((f) => (
            <label key={f.id} className="field">
              <span>{f.label}</span>
              {/date/i.test(f.id) ? <input value={p.fields[f.id] ?? ""} onChange={(e) => setField(f.id, e.target.value)} aria-label={f.label} /> : <textarea rows={f.id === "originalWord" ? 4 : 2} value={p.fields[f.id] ?? ""} onChange={(e) => setField(f.id, e.target.value)} aria-label={f.label} />}
            </label>
          ))}
        </fieldset>
      ))}
      <fieldset className="remember-prophetic__part">
        <legend>Privacy</legend>
        <label className="field"><span>Who it was for (as you'd want it printed)</span><input value={p.recipient ?? ""} onChange={(e) => set({ recipient: e.target.value })} aria-label="Recipient" /></label>
        <label className="check"><input type="checkbox" checked={!!p.anonymize} onChange={(e) => set({ anonymize: e.target.checked })} data-testid="anonymize" /> Don't print their name</label>
        {p.anonymize && <label className="field"><span>Print instead</span><input value={p.anonymousAs ?? ""} placeholder="a sister in Christ" onChange={(e) => set({ anonymousAs: e.target.value })} aria-label="Print instead" /></label>}
        <label className="check"><input type="checkbox" checked={!!p.privateOnly} onChange={(e) => set({ privateOnly: e.target.checked })} data-testid="private-only" /> Keep this record private: saved, but never printed or exported</label>
      </fieldset>
      <button className="btn btn--ghost" onClick={() => { if (window.confirm("Remove the Prophetic Milestone record from this memorial?")) update((e) => { const { prophetic: _drop, ...rest } = e; return rest as MemorialEntry; }); }}>Remove the Prophetic Milestone</button>
    </div>
  );
}

export function CollectionsPanel({ entry, update }: { entry: MemorialEntry; update: Upd }) {
  const sug = suggestedCollections(entry);
  const toggle = (c: CollectionId) => update((e) => ({ ...e, collections: (e.collections ?? []).includes(c) ? (e.collections ?? []).filter((x) => x !== c) : [...(e.collections ?? []), c] }));
  return (
    <div className="remember-collections" data-testid="collections-panel">
      <h3>Collections (optional)</h3>
      <div className="remember-chips" role="group" aria-label="Collections">
        {COLLECTIONS.map((c) => (
          <button key={c.id} type="button" className={`btn${sug.includes(c.id) ? " remember-chip--suggested" : ""}`} aria-pressed={(entry.collections ?? []).includes(c.id)} onClick={() => toggle(c.id)} title={c.hint} data-collection={c.id}>{c.label}</button>
        ))}
      </div>
      {sug.length > 0 && <p className="hint">Suggested from your categories (you decide). A memorial can be in more than one.</p>}
    </div>
  );
}

export function UpdatesPanel({ entry, update, all, onEntry }: { entry: MemorialEntry; update: Upd; all: MemorialEntry[]; onEntry: (id: string) => void }) {
  const [date, setDate] = useState("");
  const [text, setText] = useState("");
  const others = all.filter((e) => e.id !== entry.id);
  const related = (entry.related ?? []).map((id) => all.find((e) => e.id === id)).filter((e): e is MemorialEntry => !!e);
  return (
    <div className="remember-updates" data-testid="updates-panel">
      <h3>Dated updates</h3>
      <p className="hint">Add what you understood later, or what happened next. Your original story is never changed; updates print after it, each with its date.</p>
      <ol className="remember-update-list">
        {(entry.updates ?? []).map((u) => (
          <li key={u.id}>
            <div className="row">
              <input value={u.date} onChange={(e) => update((x) => ({ ...x, updates: (x.updates ?? []).map((y) => (y.id === u.id ? { ...y, date: e.target.value } : y)) }))} aria-label="Update date" style={{ width: "10em" }} />
              <button className="btn btn--ghost" onClick={() => update((x) => ({ ...x, updates: (x.updates ?? []).filter((y) => y.id !== u.id) }))}>Remove</button>
            </div>
            <textarea rows={3} value={u.text} onChange={(e) => update((x) => ({ ...x, updates: (x.updates ?? []).map((y) => (y.id === u.id ? { ...y, text: e.target.value } : y)) }))} aria-label="Update text" />
          </li>
        ))}
      </ol>
      <div className="row">
        <input value={date} onChange={(e) => setDate(e.target.value)} placeholder="Date, e.g. March 2026" aria-label="New update date" style={{ width: "12em" }} />
        <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="What you understand now, or what happened next" aria-label="New update" style={{ flex: 1 }} data-testid="new-update" />
        <button className="btn" disabled={!text.trim()} onClick={() => { update((x) => ({ ...x, updates: [...(x.updates ?? []), { id: newId("upd"), date: date.trim(), text: text.trim(), addedAt: now() }], status: x.status === "memorialized" ? "still-unfolding" : x.status })); setDate(""); setText(""); }} data-testid="add-update">Add update</button>
      </div>
      <h3>Related entries</h3>
      <p className="hint">Connect memorials that belong together, without making them mean the same thing.</p>
      <ul className="remember-related">
        {related.map((r) => (
          <li key={r.id}>
            <button className="btn btn--ghost" onClick={() => onEntry(r.id)}>{entryTitle(r)}</button>
            <button className="btn btn--ghost" onClick={() => update((x) => ({ ...x, related: (x.related ?? []).filter((y) => y !== r.id) }))} aria-label={`Unlink ${entryTitle(r)}`}>Unlink</button>
          </li>
        ))}
      </ul>
      {others.some((o) => !(entry.related ?? []).includes(o.id)) && (
        <select value="" onChange={(e) => e.target.value && update((x) => ({ ...x, related: [...(x.related ?? []), e.target.value] }))} aria-label="Connect a related entry" data-testid="add-related">
          <option value="">Connect a related entry…</option>
          {others.filter((o) => !(entry.related ?? []).includes(o.id)).map((o) => <option key={o.id} value={o.id}>{entryTitle(o)}</option>)}
        </select>
      )}
    </div>
  );
}
