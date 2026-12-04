/**
 * THE FEELER JOURNAL: one component per page kind, laid out in inches from the shared geometry
 * (presets/feelerJournal/plan.ts), so every page fits 7 × 10, 8 × 10 and 8.5 × 11 in alike.
 * The words, the cover and the watercolor corners come from the pack (presets/feelerJournal/pack.ts), not from
 * this repository.
 */
import type { CSSProperties, ReactNode } from "react";
import {
  FEELER_BANDS, FEELER_PROMPT_COL, FEELER_ROW, FEELER_SIZES, isEntryPage, pageGeometry,
  type FeelerPage, type FeelerSection, type FeelerSettings, type FeelerSizeId,
} from "../../presets/feelerJournal/plan";
import type { FeelerTemplateId } from "../../presets/feelerJournal/pack";
import { themeStyle } from "../../presets/feelerJournal/theme";
import { useFeeler, useFeelerTheme } from "./FeelerPackContext";
import "./feeler.css";

const inch = (n: number) => `${n}in`;
/** The reference layout drops the running head: the text block starts this much higher (inches). */
const REF_BODY_UP = 0.17;

/* ───────────────────────── shared pieces ───────────────────────── */

function Title({ text, kicker, small }: { text: string; kicker?: string; small?: boolean }) {
  return (
    <div style={{ marginBottom: "0.14in" }}>
      <div className={`fj-title${small ? " fj-title--small" : ""}`}>
        <span className="fj-title__rule" />
        <span className="fj-title__text">{text}</span>
        <span className="fj-title__rule" />
      </div>
      {kicker && <div className="fj-kicker">{kicker}</div>}
    </div>
  );
}

function Heading({ text }: { text: string }) {
  return <div className="fj-h"><span className="fj-h__rule" />{text}<span className="fj-h__rule" /></div>;
}

function Ribbon({ text, small }: { text: string; small?: boolean }) {
  return (
    <span className={`fj-ribbon${small ? " fj-ribbon--small" : ""}`}>
      <span className="fj-ribbon__body">{text}</span>
      <span className="fj-ribbon__slash" />
    </span>
  );
}

/** Lined writing space; `grow` fills what is left of the body. Handwriting (samples) sits on the lines. */
function Lines({ rows, grow, hand, dots }: { rows?: number; grow?: boolean; hand?: string[]; dots?: boolean }) {
  const style: CSSProperties = grow ? { flex: "1 1 0", minHeight: inch(FEELER_ROW) } : { height: inch((rows ?? 1) * FEELER_ROW), flex: "none" };
  return (
    <div className={dots ? "fj-dots" : "fj-lines"} style={style} data-lines={rows ?? "fill"}>
      {hand?.map((t, i) => <p key={i} className="fj-hand">{t}</p>)}
    </div>
  );
}

function Fill({ label, value, grow = true }: { label: string; value?: string; grow?: boolean }) {
  return (
    <div className="fj-fill" style={grow ? { flex: 1 } : undefined}>
      <span className="fj-label">{label}</span>
      <span className="fj-fill__line">{value && <span className="fj-fill__value">{value}</span>}</span>
    </div>
  );
}

function Check({ label, on, circle }: { label: string; on?: boolean; circle?: boolean }) {
  return <span className="fj-check"><span className={`${circle ? "fj-circle" : "fj-box"}${on ? (circle ? " fj-circle--on" : " fj-box--on") : ""}`} />{label}</span>;
}

/** The margin prompt column of a guided entry page. */
function PromptColumn({ section, continued, children }: { section: FeelerSection; continued: boolean; children?: ReactNode }) {
  const C = useFeeler().content;
  const s = C.SECTIONS[section];
  return (
    <>
      <Ribbon text={s.title} small />
      <p className="fj-col__q">{s.question}</p>
      {continued ? (
        <p className="fj-label" style={{ marginTop: "0.12in", fontSize: "5.4pt" }}>{C.LABELS.marginNotes}</p>
      ) : (
        <>
          <p className="fj-col__intro">{s.intro}</p>
          <span className="fj-col__rule" />
          {s.prompts.map((p) => <p key={p} className="fj-col__prompt">{p}</p>)}
          {children}
        </>
      )}
      {s.next && (continued || section === "interpretation") && (
        <div className="fj-next">
          <p className="fj-next__label">{C.LABELS.next} · {s.next.label}</p>
          <p className="fj-next__text">{s.next.text}</p>
        </div>
      )}
    </>
  );
}

/* ───────────────────────── the page frame ───────────────────────── */

type FrameProps = { page: FeelerPage; settings: FeelerSettings; head?: string; children?: ReactNode; corners?: "normal" | "title" | "none"; column?: ReactNode; /** Reference layout: keep the running head on this page (continuation pages). */ refHead?: boolean; /** Children are placed straight on the page (no text block), for full-bleed design. */ bare?: boolean };

/** One interior page: corners, running head, body, footer with page number (outer) and Entry No. (binding side). */
export function Frame({ page, settings, head, children, corners = "normal", column, bare, refHead }: FrameProps) {
  const { content: C, images } = useFeeler();
  const theme = useFeelerTheme();
  const g0 = pageGeometry(settings.interior, page.side);
  // The reference layout has no running head, so its text block starts higher (same bottom).
  const ref = settings.layout === "reference", up = ref && !refHead ? REF_BODY_UP : 0;
  const g = ref ? { ...g0, bodyTop: g0.bodyTop - up, bodyH: g0.bodyH + up } : g0;
  // The corner art: the cover's purple, or the original wine watercolor (packs made before Dec 4 carry only one set).
  const corners_ = settings.corners === "original" && images.cornerTopOriginal && images.cornerBottomOriginal
    ? { top: images.cornerTopOriginal, bottom: images.cornerBottomOriginal }
    : { top: images.cornerTop, bottom: images.cornerBottom };
  // A theme can replace the art, scale it, move it in from its corner and fade it; with none, the art is exactly as designed.
  const ct = theme?.corners;
  const cornerSrc = { top: ct?.top ?? corners_.top, bottom: ct?.bottom ?? corners_.bottom };
  const cScale = ct?.scale ?? 1, cdx = ct?.dx ?? 0, cdy = ct?.dy ?? 0;
  const cFade = ct?.opacity !== undefined && ct.opacity < 1 ? { opacity: ct.opacity } : {};
  const right = page.side === "right";
  const big = corners === "title";
  const topW = (big ? 3.6 : 2.1) * cScale, botW = (big ? 2.3 : 1.4) * cScale;
  const bandY = g.top, footY = g.h - g.top - FEELER_BANDS.foot;
  // The reference layout sets the footer a little lower and the page number further in from the outer edge.
  const footDown = ref ? 0.07 : 0, numIn = ref ? 0.42 : 0;
  const outerX = right ? g.left + g.blockW : g.left;
  const bindingX = right ? g.left : g.left + g.blockW;
  const colW = FEELER_PROMPT_COL.width + FEELER_PROMPT_COL.gap;
  return (
    <div className={`fj-page${settings.colors === "original" ? " fj-page--original" : ""}${ref ? " fj-ref" : ""}`} style={{ width: inch(g.w), height: inch(g.h), ...themeStyle(theme) }} data-pdf={page.pdf} data-side={page.side} data-kind={page.kind} data-colors={settings.colors}>
      {corners !== "none" && (
        <>
          {/* The top art sits at the art's top-left; mirrored to reach the outer top corner of a right-hand page. */}
          <img className="fj-corner" src={cornerSrc.top} alt="" style={{ width: inch(topW), top: cdy ? inch(cdy) : 0, [right ? "right" : "left"]: cdx ? inch(cdx) : 0, transform: right ? "scaleX(-1)" : undefined, ...cFade }} />
          {/* The bottom art sits at the art's bottom-right: as supplied on a right-hand page, mirrored on a left-hand page. */}
          <img className="fj-corner" src={cornerSrc.bottom} alt="" style={{ width: inch(botW), bottom: cdy ? inch(cdy) : 0, [right ? "right" : "left"]: cdx ? inch(cdx) : 0, transform: right ? undefined : "scaleX(-1)", ...cFade }} />
        </>
      )}
      {head && (!ref || refHead) && (
        <div className="fj-band" style={{ left: inch(g.left), width: inch(g.blockW), top: inch(bandY), height: inch(FEELER_BANDS.head) }}>
          <span className="fj-band__rule" /><span className="fj-head">{head}</span><span className="fj-band__rule" />
        </div>
      )}
      {column && (
        <div className="fj-col" style={{ left: inch(g.left), top: inch(g.bodyTop + FEELER_PROMPT_COL.contentTop), width: inch(FEELER_PROMPT_COL.width), height: inch(g.bodyH - FEELER_PROMPT_COL.contentTop) }} data-testid="fj-prompt-col">
          {column}
        </div>
      )}
      {bare ? children : (
        <div className="fj-body" style={{ left: inch(g.left + (column ? colW : 0)), top: inch(g.bodyTop), width: inch(g.blockW - (column ? colW : 0)), height: inch(g.bodyH) }}>
          {children}
        </div>
      )}
      {page.number !== null && (
        <>
          <div className="fj-band" style={{ left: inch(g.left), width: inch(g.blockW), top: inch(footY + footDown), height: inch(FEELER_BANDS.foot) }}>
            <span className="fj-band__rule" /><span className="fj-foot">{C.BRAND.footer}</span><span className="fj-band__rule" />
          </div>
          <span className="fj-pnum" style={{ top: inch(footY + 0.07 + footDown), [right ? "right" : "left"]: inch((right ? g.w - outerX : outerX) + numIn) }}>{page.number}</span>
          {isEntryPage(page) && (
            <span className="fj-entryno" style={{ top: inch(footY + 0.09 + footDown), [right ? "left" : "right"]: inch(right ? bindingX : g.w - bindingX) }}>{C.LABELS.entryNoFooter}</span>
          )}
        </>
      )}
    </div>
  );
}

/* ───────────────────────── page kinds ───────────────────────── */

export function CoverPage({ size }: { size: FeelerSizeId }) {
  const { images } = useFeeler();
  const theme = useFeelerTheme();
  const { w, h } = FEELER_SIZES[size];
  // The supplied 8.5 × 11 in cover, used as it is; at other sizes it is centred and trimmed to fill (never stretched).
  return (
    <div className="fj-page" style={{ width: inch(w), height: inch(h) }} data-kind="cover">
      <img src={theme?.cover?.image ?? images.cover} alt="The Feeler Journal cover" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    </div>
  );
}

const sizeWords = (s: FeelerSizeId) => FEELER_SIZES[s].label.replace(" in", " in");

function TitlePage(p: { page: FeelerPage; settings: FeelerSettings }) {
  const C = useFeeler().content;
  if (p.settings.layout === "reference") {
    // The reference title page: a deep band with gold rules across the page, the title in white, then the line, the maker and the verse.
    return (
      <Frame {...p} corners="title" bare>
        <div className="fj-tband"><div className="fj-tband__script">{C.BRAND.title[0]}</div><div className="fj-tband__sub fj-cinzel">{C.BRAND.title[1]}</div><div className="fj-tband__kick">{C.BRAND.subtitle}</div></div>
        <p className="fj-tp__tag">{C.BRAND.tagline}</p>
        <p className="fj-tp__maker">{C.BRAND.maker}</p>
        {p.settings.interiorGuide && <p className="fj-tp__note">{C.LABELS.prototypeNote} · {sizeWords(p.settings.interior)}</p>}
        <div className="fj-tp__verse"><p>{C.BRAND.titleVerse.text}</p><p className="fj-tp__ref">{C.BRAND.titleVerse.ref}</p></div>
      </Frame>
    );
  }
  return (
    <Frame {...p} corners="title">
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: "0.1in" }}>
        <div className="fj-titlepage__script" style={{ fontSize: "64pt" }}>{C.BRAND.title[0]}</div>
        <div className="fj-cinzel" style={{ fontSize: "15pt", color: "var(--deep)", marginTop: "-0.05in" }}>{C.BRAND.title[1]}</div>
        <div className="fj-title" style={{ marginTop: "0.1in" }}><span className="fj-title__rule" /><span style={{ fontFamily: "FJ Playfair", fontStyle: "italic", fontSize: "12pt", color: "var(--deep)" }}>{C.BRAND.subtitle}</span><span className="fj-title__rule" /></div>
        <p className="fj-kicker" style={{ letterSpacing: "0.3em" }}>{C.BRAND.tagline}</p>
        <p className="fj-label" style={{ marginTop: "0.5in" }}>{C.BRAND.maker}</p>
        {p.settings.interiorGuide && <p className="fj-hint" style={{ color: "var(--mauve)" }}>{C.LABELS.prototypeNote} · {sizeWords(p.settings.interior)}</p>}
        <div style={{ maxWidth: "3.8in", marginTop: "0.35in" }}>
          <p style={{ fontStyle: "italic", fontSize: "9.5pt" }}>{C.BRAND.titleVerse.text}</p>
          <p className="fj-label" style={{ marginTop: "0.06in" }}>{C.BRAND.titleVerse.ref}</p>
        </div>
      </div>
    </Frame>
  );
}

function InteriorGuidePage(p: { page: FeelerPage; settings: FeelerSettings }) {
  const C = useFeeler().content;
  const g = pageGeometry(p.settings.interior, "right");
  const fill = (t: string) => t.replace("{size}", sizeWords(p.settings.interior)).replace("{cover}", sizeWords(p.settings.cover)).replace("{lines}", String(g.lines));
  return (
    <Frame {...p} head={C.INTERIOR_GUIDE.title}>
      <Title text={C.INTERIOR_GUIDE.title} kicker={C.INTERIOR_GUIDE.kicker} />
      <p className="fj-para">{C.INTERIOR_GUIDE.intro}</p>
      <Heading text={C.INTERIOR_GUIDE.insideHeading} />
      <p className="fj-para">{C.INTERIOR_GUIDE.inside}</p>
      <Heading text={C.INTERIOR_GUIDE.specsHeading} />
      <div style={{ display: "grid", gridTemplateColumns: "1.05in 1fr", rowGap: "0.06in", columnGap: "0.12in" }}>
        {C.INTERIOR_GUIDE.specs.map(([k, v0]) => [k, k === "Color" && C.INTERIOR_GUIDE.colorText ? C.INTERIOR_GUIDE.colorText[p.settings.colors] : v0] as [string, string]).map(([k, v]) => [<span key={k} className="fj-label" style={{ paddingTop: "0.03in" }}>{k}</span>, <span key={k + "v"} style={{ fontSize: "8.6pt", lineHeight: 1.45 }}>{fill(v)}</span>])}
      </div>
      <div className="fj-field-box" style={{ marginTop: "0.18in" }}>
        <p className="fj-label">{C.INTERIOR_GUIDE.openLabel}</p>
        <p style={{ fontSize: "8.6pt", marginTop: "0.04in" }}>{C.INTERIOR_GUIDE.open}</p>
      </div>
    </Frame>
  );
}

function FoundationsPage(p: { page: FeelerPage; settings: FeelerSettings }) {
  const C = useFeeler().content;
  return (
    <Frame {...p} head={C.FOUNDATIONS.title}>
      <Title text={C.FOUNDATIONS.title} kicker={C.FOUNDATIONS.kicker} />
      <p style={{ textAlign: "center", fontStyle: "italic", marginBottom: "0.1in" }}>{C.FOUNDATIONS.intro}</p>
      <div style={{ columnCount: 2, columnGap: "0.25in", flex: 1, fontSize: "7.8pt", lineHeight: 1.4 }}>
        {C.FOUNDATIONS.verses.map(([ref, text, note]) => (
          <div key={ref} style={{ breakInside: "avoid", marginBottom: "0.09in" }}>
            <p className="fj-label">{ref}</p>
            <p style={{ marginTop: "0.02in" }}>{text}</p>
            <p style={{ fontStyle: "italic", color: "var(--deep)", marginTop: "0.02in" }}>{note}</p>
          </div>
        ))}
      </div>
      <p className="fj-hint" style={{ textAlign: "center", fontSize: "6.8pt" }}>{C.FOUNDATIONS.notice}</p>
    </Frame>
  );
}

function TeachingPage(p: { page: FeelerPage; settings: FeelerSettings; n: number }) {
  const C = useFeeler().content;
  const t = C.TEACHING[p.n - 1];
  const ref = p.settings.layout === "reference", cont = ref && p.n > 1;
  return (
    <Frame page={p.page} settings={p.settings} head={t.title} refHead={cont}>
      {/* Reference layout: the first teaching page opens with the script title; the next ones keep the running head and open with a heading. */}
      {cont ? <Heading text={t.kicker ?? t.title} /> : <Title text={t.title} kicker={t.kicker} small={t.title.length > 16} />}
      {t.blocks.map((b, i) => {
        if (b.type === "heading") return <Heading key={i} text={b.text} />;
        if (b.type === "para") return <p key={i} className="fj-para">{b.text}</p>;
        if (b.type === "callout") return (
          <div key={i} className="fj-field-box" style={{ marginTop: "0.08in" }}>
            <p className="fj-label">{b.label}</p>
            <p style={{ fontStyle: "italic", marginTop: "0.04in" }}>{b.text}</p>
          </div>
        );
        if (b.type === "cards" && ref) return (
          <div key={i} className="fj-rows">
            {b.items.map((c) => (
              <div key={c.title} className="fj-rows__row"><span className="fj-rows__label">{c.title}</span><div><p className="fj-rows__main">{c.question}</p><p className="fj-rows__hint">{c.text}</p></div></div>
            ))}
          </div>
        );
        if (b.type === "steps" && ref) return (
          <div key={i} className="fj-rows">
            {b.items.map((s) => <div key={s.title} className="fj-rows__row"><span className="fj-rows__label">{s.title}</span><p className="fj-rows__main">{s.text}</p></div>)}
          </div>
        );
        if (b.type === "cards") return (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.1in", margin: "0.04in 0 0.12in" }}>
            {b.items.map((c) => (
              <div key={c.title} className="fj-field-box" style={{ padding: "0.09in 0.1in" }}>
                <Ribbon text={c.title} small />
                <p style={{ fontFamily: "FJ Playfair", fontStyle: "italic", color: "var(--deep)", fontSize: "8.3pt", lineHeight: 1.3, margin: "0.06in 0 0.04in" }}>{c.question}</p>
                <p style={{ fontSize: "7.8pt", lineHeight: 1.4 }}>{c.text}</p>
              </div>
            ))}
          </div>
        );
        return (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "1.05in 1fr", rowGap: "0.05in", columnGap: "0.12in", fontSize: "8.6pt", lineHeight: 1.45 }}>
            {b.items.map((s) => [<span key={s.title} className="fj-label" style={{ paddingTop: "0.03in" }}>{s.title}</span>, <span key={s.title + "t"}>{s.text}</span>])}
          </div>
        );
      })}
    </Frame>
  );
}

function HowToUsePage(p: { page: FeelerPage; settings: FeelerSettings }) {
  const C = useFeeler().content;
  return (
    <Frame {...p} head={C.HOW_TO_USE.title}>
      <Title text={C.HOW_TO_USE.title} kicker={C.HOW_TO_USE.kicker} small />
      <p style={{ textAlign: "center", fontStyle: "italic", marginBottom: "0.12in" }}>{C.HOW_TO_USE.intro}</p>
      <div style={{ display: "grid", gap: "0.1in" }}>
        {C.HOW_TO_USE.steps.map(([title, q, text], i) => (
          <div key={title} style={{ display: "grid", gridTemplateColumns: "0.34in 1fr", gap: "0.1in", alignItems: "start" }}>
            <span style={{ width: "0.3in", height: "0.3in", borderRadius: "50%", background: "var(--ribbon)", color: "var(--ribbon-text, #fff)", display: "grid", placeItems: "center", fontFamily: "FJ Playfair", fontStyle: "italic", fontSize: "11pt" }}>{i + 1}</span>
            <div>
              <p><span style={{ fontFamily: "FJ Playfair", fontWeight: 600, color: "var(--deep)", fontSize: "11pt" }}>{title}</span> <span style={{ fontFamily: "FJ Playfair", fontStyle: "italic", color: "var(--deep)" }}>{q}</span></p>
              <p style={{ fontSize: "8.8pt" }}>{text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="fj-field-box" style={{ marginTop: "auto", textAlign: "center" }}>
        <p className="fj-label">{C.HOW_TO_USE.flowLabel}</p>
        <p style={{ fontFamily: "FJ Playfair", fontStyle: "italic", color: "var(--deep)", marginTop: "0.03in" }}>{C.HOW_TO_USE.flow}</p>
      </div>
    </Frame>
  );
}

function GuidelinesPage(p: { page: FeelerPage; settings: FeelerSettings }) {
  const C = useFeeler().content;
  return (
    <Frame {...p} head={C.GUIDELINES.title}>
      <Title text={C.GUIDELINES.title} kicker={C.GUIDELINES.kicker} />
      <div style={{ display: "grid", gap: "0.07in" }}>
        {C.GUIDELINES.items.map(([lead, text]) => (
          <p key={lead} style={{ display: "flex", gap: "0.1in" }}><span className="fj-dot" style={{ marginTop: "0.05in", background: "var(--gold)", borderColor: "var(--gold)" }} /><span><b style={{ color: "var(--deep)", fontWeight: 600 }}>{lead}</b> {text}</span></p>
        ))}
      </div>
      <div className="fj-field-box" style={{ marginTop: "0.14in" }}>
        <p className="fj-label">{C.GUIDELINES.calloutLabel}</p>
        <p style={{ fontStyle: "italic", marginTop: "0.04in" }}>{C.CORROBORATION}</p>
      </div>
      <Heading text={C.GUIDELINES.firstHeading} />
      <p className="fj-para">{C.GUIDELINES.first}</p>
    </Frame>
  );
}

function DividerPage(p: { page: FeelerPage; settings: FeelerSettings; id: "samples" | "guided" | "templates" }) {
  const C = useFeeler().content;
  const d = C.DIVIDERS[p.id];
  const lines = pageGeometry(p.settings.interior, "right").lines;
  return (
    <Frame page={p.page} settings={p.settings} corners="title">
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", gap: "0.08in" }}>
        <p className="fj-kicker" style={{ color: "var(--mauve)" }}>{d.kicker}</p>
        <Title text={d.title} kicker={d.subtitle} />
        <div style={{ maxWidth: "4.4in", display: "grid", gap: "0.08in" }}>{d.paras.map((t) => <p key={t}>{t}</p>)}</div>
        {d.specs.length > 0 && (
          <div style={{ display: "flex", gap: "0.3in", marginTop: "0.2in" }}>
            {d.specs.map(([k, v]) => (
              <div key={k}><p className="fj-label">{k}</p><p style={{ fontSize: "8.4pt", maxWidth: "1.5in" }}>{v.replace("{lines}", String(lines))}</p></div>
            ))}
          </div>
        )}
      </div>
    </Frame>
  );
}

/** The header fields of an entry's Record page (blank, or filled in on the samples). */
function RecordFields({ sample }: { sample?: { entryTitle: string; howItCame: string } }) {
  const C = useFeeler().content;
  return (
    <div className="fj-field-box" style={{ flex: "none", display: "grid", gap: "0.02in", marginBottom: "0.06in" }} data-testid="fj-record-fields">
      <Fill label={C.LABELS.entryTitle} value={sample?.entryTitle} />
      <div style={{ display: "flex", gap: "0.16in" }}>
        <Fill label={C.LABELS.entryNo} /><Fill label={C.LABELS.dateOfExperience} /><Fill label={C.LABELS.dateRecorded} />
      </div>
      {sample ? (
        <Fill label={C.LABELS.howItCame} value={sample.howItCame} />
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.04in 0.14in", paddingTop: "0.05in" }}>
          <span className="fj-label">{C.LABELS.howItCame}</span>
          {C.HOW_IT_CAME.map((h) => <span key={h} className="fj-check" style={{ fontSize: "7.6pt" }}><span className="fj-dot" />{h}</span>)}
        </div>
      )}
    </div>
  );
}

function SampleSection({ label, question, paras }: { label: string; question: string; paras: string[] }) {
  return (
    <div style={{ flex: "none", marginTop: "0.08in" }}>
      <p style={{ display: "flex", alignItems: "center", gap: "0.08in" }}><Ribbon text={label} small /><span style={{ fontFamily: "FJ Playfair", fontStyle: "italic", color: "var(--deep)", fontSize: "9pt" }}>{question}</span></p>
      <Lines rows={paras.reduce((n, t) => n + Math.ceil(t.length / 62), 0) + 1} hand={paras} />
    </div>
  );
}

function SampleStory(p: { page: FeelerPage; settings: FeelerSettings; sample: 1 | 2 }) {
  const C = useFeeler().content;
  const s = C.SAMPLES[`${p.sample}`];
  return (
    <Frame page={p.page} settings={p.settings} head={s.title}>
      <Title text={s.title} kicker={s.kicker} small />
      <RecordFields sample={s} />
      <SampleSection label={C.SECTIONS.record.title} question={C.SECTIONS.record.question} paras={s.record} />
      <SampleSection label={C.SECTIONS.brainstorm.title} question={C.SECTIONS.brainstorm.question} paras={s.brainstorm} />
      <Lines grow />
    </Frame>
  );
}

function SampleContinued(p: { page: FeelerPage; settings: FeelerSettings; sample: 1 | 2 }) {
  const C = useFeeler().content;
  const s = C.SAMPLES[`${p.sample}`];
  return (
    <Frame page={p.page} settings={p.settings} head={`${s.title} · ${C.LABELS.continued}`}>
      <SampleSection label={C.SECTIONS.interpretation.title} question={C.SECTIONS.interpretation.question} paras={[s.interpretation]} />
      <SampleSection label={C.SECTIONS.application.title} question={C.LABELS.sampleApplicationQuestion} paras={[s.application.purposes, s.application.intended, s.application.done]} />
      <div style={{ flex: "none", marginTop: "0.08in" }}>
        <p style={{ display: "flex", alignItems: "center", gap: "0.08in" }}><Ribbon text={C.SECTIONS.revisit.title} small /><span style={{ fontFamily: "FJ Playfair", fontStyle: "italic", color: "var(--deep)", fontSize: "9pt" }}>{C.SECTIONS.revisit.question}</span></p>
        {s.revisit.map((r) => (
          <div key={r.label}>
            <p className="fj-label" style={{ marginTop: "0.05in" }}>{r.label}</p>
            <Lines rows={Math.ceil(r.text.length / 62) + 1} hand={[r.text]} />
          </div>
        ))}
      </div>
      <Lines grow />
    </Frame>
  );
}

function EntryReviewPage(p: { page: FeelerPage; settings: FeelerSettings; sample?: 1 | 2 }) {
  const C = useFeeler().content;
  const s = p.sample ? C.SAMPLES[`${p.sample}`] : null;
  return (
    <Frame page={p.page} settings={p.settings} head={C.REVIEW.title}>
      <Title text={C.REVIEW.title} kicker={C.REVIEW.kicker} small />
      <p style={{ display: "flex" }}><Ribbon text={C.REVIEW.processHeading} small /></p>
      <div style={{ display: "grid", gap: "0.05in", margin: "0.08in 0 0.04in" }}>
        {C.REVIEW.process.map((t) => <Check key={t} label={t} on={!!s} />)}
      </div>
      <p className="fj-hint">{C.REVIEW.processNote}</p>
      {([[C.REVIEW.takeaway, s?.takeaway], [C.REVIEW.learned, s?.learned]] as [string[], string | undefined][]).map(([[h, q], hand]) => (
        <div key={h} style={{ marginTop: "0.1in", display: "flex", flexDirection: "column", flex: "1 1 0" }}>
          <p style={{ display: "flex" }}><Ribbon text={h} small /></p>
          <p className="fj-hint" style={{ margin: "0.04in 0" }}>{q}</p>
          <Lines grow hand={hand ? [hand] : undefined} />
        </div>
      ))}
    </Frame>
  );
}

function WherePage(p: { page: FeelerPage; settings: FeelerSettings; sample?: 1 | 2 }) {
  const C = useFeeler().content;
  const s = p.sample ? C.SAMPLES[`${p.sample}`] : null;
  return (
    <Frame page={p.page} settings={p.settings} head={C.WHERE.title}>
      <Title text={C.WHERE.heading} kicker={C.WHERE.kicker} small />
      <p style={{ fontSize: "8.2pt", fontStyle: "italic", textAlign: "center" }}>{C.WHERE.intro}</p>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "0.04in 0" }}><div style={{ width: "2.2in" }}><Fill label={C.WHERE.updated} /></div></div>
      <div style={{ columnCount: 2, columnGap: "0.2in" }}>
        {C.WHERE.groups.map((gr) => (
          <div key={gr.title} style={{ breakInside: "avoid", marginBottom: "0.08in" }}>
            <p className="fj-label">{gr.title} <span style={{ color: "var(--mauve)", letterSpacing: "0.12em" }}>· {gr.hint}</span></p>
            <div style={{ display: "grid", gap: "0.03in", marginTop: "0.04in" }}>
              {gr.options.map((o) => <Check key={o} label={o} circle={!gr.multi} on={!!s?.marks[gr.title]?.includes(o)} />)}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: "1 1 0", marginTop: "0.04in" }}>
        <p style={{ display: "flex" }}><Ribbon text={C.WHERE.feedback[0]} small /></p>
        <p className="fj-hint" style={{ margin: "0.04in 0" }}>{C.WHERE.feedback[1]}</p>
        <Lines grow hand={s ? [s.feedback] : undefined} />
      </div>
      <p className="fj-hint" style={{ fontSize: "6.8pt", marginTop: "0.04in" }}>{C.CORROBORATION}</p>
    </Frame>
  );
}

function TrackerPage(p: { page: FeelerPage; settings: FeelerSettings; which: "discernment" | "pattern"; continued: boolean }) {
  const C = useFeeler().content;
  const t = C.TRACKERS[p.which];
  const g = pageGeometry(p.settings.interior, p.page.side);
  // Both trackers keep the same rows so a row on one faces the same row on the other.
  const headerIn = 0.62 + 0.36;
  const legendIn = p.continued ? 0 : p.which === "pattern" ? 0.95 : 0.7;
  const rows = Math.floor((g.bodyH - headerIn - FEELER_ROW - 0.98 * (p.continued ? 0 : 1)) / FEELER_ROW);
  const total = t.columns.reduce((n, [, w]) => n + w, 0);
  return (
    <Frame page={p.page} settings={p.settings} head={p.continued ? `${t.title} · ${C.LABELS.continued}` : t.title}>
      <Title text={p.continued ? `${t.title} · ${C.LABELS.continued}` : t.title} kicker={p.continued ? undefined : t.kicker} small />
      <table className="fj-table" data-rows={rows}>
        <colgroup>{t.columns.map(([c, w]) => <col key={c} style={{ width: `${(w / total) * 100}%` }} />)}</colgroup>
        <thead><tr>{t.columns.map(([c]) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{Array.from({ length: Math.max(1, rows) }, (_, i) => <tr key={i}>{t.columns.map(([c]) => <td key={c} />)}</tr>)}</tbody>
      </table>
      {!p.continued && (
        <div style={{ marginTop: "auto", fontSize: "7.2pt", lineHeight: 1.4, display: "grid", gap: "0.03in", minHeight: inch(legendIn - 0.2) }}>
          {t.legend.map(([k, v]) => <p key={k}><span className="fj-label">{k}</span> {v}</p>)}
          <p className="fj-hint">{t.note}</p>
        </div>
      )}
    </Frame>
  );
}

function SeasonPage(p: { page: FeelerPage; settings: FeelerSettings }) {
  const C = useFeeler().content;
  return (
    <Frame {...p} head={C.SEASON.title}>
      <Title text={C.SEASON.title} kicker={C.SEASON.kicker} small />
      <div className="fj-field-box" style={{ display: "grid", gap: "0.02in" }}>
        {C.SEASON.top.map((row) => <div key={row[0]} style={{ display: "flex", gap: "0.16in" }}>{row.map((f) => <Fill key={f} label={f} />)}</div>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "0.2in", marginTop: "0.06in" }}>
        {C.SEASON.counts.map((c) => <Fill key={c} label={c} />)}
      </div>
      <p style={{ display: "flex", marginTop: "0.12in" }}><Ribbon text={C.SEASON.patternsHeading} small /></p>
      <div style={{ display: "grid", gap: "0.02in", marginTop: "0.04in" }}>{C.SEASON.patterns.map((c) => <Fill key={c} label={c} />)}</div>
      <p style={{ display: "flex", marginTop: "0.12in" }}><Ribbon text={C.SEASON.noticing[0]} small /></p>
      <p className="fj-hint" style={{ margin: "0.04in 0" }}>{C.SEASON.noticing[1]}</p>
      <Lines grow />
      <p className="fj-hint" style={{ fontSize: "6.8pt", marginTop: "0.04in" }}>{C.SEASON.note}</p>
    </Frame>
  );
}

/** A guided entry page: prompt column on the left, writing lines uninterrupted to the bottom. */
function EntryPage(p: { page: FeelerPage; settings: FeelerSettings; section: FeelerSection; continued: boolean }) {
  const C = useFeeler().content;
  const s = C.SECTIONS[p.section];
  const head = p.continued ? `${s.title} · ${C.LABELS.continued}` : s.title;
  const purposes = p.section === "application" && (
    <div style={{ marginTop: "0.06in" }}>
      <p className="fj-label" style={{ fontSize: "5.4pt", marginBottom: "0.04in" }}>{C.LABELS.possiblePurposes}</p>
      <div style={{ display: "grid", gap: "0.03in" }}>{C.PURPOSES.map((x) => <span key={x} className="fj-check" style={{ fontSize: "7pt", gap: "0.04in" }}><span className="fj-box" style={{ width: "0.1in", height: "0.1in" }} />{x}</span>)}</div>
    </div>
  );
  return (
    <Frame page={p.page} settings={p.settings} head={head} column={<PromptColumn section={p.section} continued={p.continued}>{purposes}</PromptColumn>}>
      {p.section === "record" && !p.continued && <RecordFields />}
      {p.section === "application" ? (
        <>
          <Lines grow />
          <p className="fj-label" style={{ height: inch(FEELER_ROW), display: "flex", alignItems: "flex-end", paddingBottom: "0.03in", flex: "none" }}>{C.LABELS.intendedResponse}</p>
          <Lines grow />
          <p className="fj-label" style={{ height: inch(FEELER_ROW), display: "flex", alignItems: "flex-end", paddingBottom: "0.03in", flex: "none" }}>{C.LABELS.whatIHaveDone}</p>
          <Lines grow />
        </>
      ) : (
        <Lines grow />
      )}
    </Frame>
  );
}

function PatternsPage(p: { page: FeelerPage; settings: FeelerSettings; continued: boolean }) {
  const C = useFeeler().content;
  const d = C.PATTERNS[p.continued ? 1 : 0];
  return (
    <Frame page={p.page} settings={p.settings} head={d.title} column={
      <>
        <Ribbon text={C.LABELS.consider} small />
        <span className="fj-col__rule" />
        {d.consider.map((q) => <p key={q} className="fj-col__prompt">{q}</p>)}
      </>
    }>
      {!p.continued && (
        <>
          <Title text={d.title} kicker={d.kicker} small />
          <div className="fj-field-box" style={{ display: "flex", gap: "0.16in", marginBottom: "0.06in" }}>{d.fields.map((f) => <Fill key={f} label={f} />)}</div>
        </>
      )}
      <Lines grow />
    </Frame>
  );
}

function TemplatePage(p: { page: FeelerPage; settings: FeelerSettings; id: FeelerTemplateId }) {
  const C = useFeeler().content;
  const t = C.TEMPLATES[p.id];
  return (
    <Frame page={p.page} settings={p.settings} head={t.title}>
      <Title text={t.title} kicker={t.kicker} small />
      <div className="fj-field-box" style={{ display: "grid", gap: "0.02in", marginBottom: "0.06in" }}>
        <div style={{ display: "flex", gap: "0.16in" }}><Fill label={C.LABELS.entryNo} /><Fill label={C.LABELS.date} /></div>
        {t.extra && <Fill label={t.extra} />}
      </div>
      <Lines grow dots={t.grid === "dots"} />
    </Frame>
  );
}

/** Any page of the journal. */
export function FeelerPageView({ page, settings }: { page: FeelerPage; settings: FeelerSettings }) {
  const p = { page, settings };
  switch (page.kind) {
    case "cover": return <CoverPage size={settings.cover} />;
    case "blank": return <Frame {...p} corners="none" />;
    case "title": return <TitlePage {...p} />;
    case "interiorGuide": return <InteriorGuidePage {...p} />;
    case "foundations": return <FoundationsPage {...p} />;
    case "teaching": return <TeachingPage {...p} n={page.n} />;
    case "howToUse": return <HowToUsePage {...p} />;
    case "guidelines": return <GuidelinesPage {...p} />;
    case "divider": return <DividerPage {...p} id={page.id} />;
    case "sampleStory": return <SampleStory {...p} sample={page.sample} />;
    case "sampleContinued": return <SampleContinued {...p} sample={page.sample} />;
    case "entryReview": return <EntryReviewPage {...p} sample={page.sample} />;
    case "whereIAmNow": return <WherePage {...p} sample={page.sample} />;
    case "tracker": return <TrackerPage {...p} which={page.which} continued={page.continued} />;
    case "seasonSummary": return <SeasonPage {...p} />;
    case "entry": return <EntryPage {...p} section={page.section} continued={page.continued} />;
    case "patterns": return <PatternsPage {...p} continued={page.continued} />;
    case "template": return <TemplatePage {...p} id={page.id} />;
  }
}
