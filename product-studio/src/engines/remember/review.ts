/**
 * My Year With God — annual and seasonal reflection (spec §12, refinement §12.10).
 *
 *   1. Choose a date range; the entries in it are listed, NONE pre-chosen for the book ("never assume every entry from
 *      the selected year belongs"). The person selects them.
 *   2. Suggestions under twelve headings come from those entries' own words only: the studio's reading (localReview:
 *      titles, categories, scriptures, fields the person filled in), or ChatGPT through the existing round trip
 *      (reviewPrompt → paste back → parseReview; no paid service). Every suggestion is editable and can be cleared.
 *   3. A presentation style and collage pictures (suggested from the selected entries' own approved pictures).
 *   4. Generate: a recap memorial (a Year of Done page holding the reviewed headings) and a book (cover, contents,
 *      the recap, a section divider, the selected memorials). Both are ordinary REMEMBER items, edited like any other.
 */
import type { DesignStyleId, MemorialBook, MemorialEntry, MemorialMedia } from "./model";
import { approvedScriptures, entryTitle, eventDate, newBook, newEntry, storyText } from "./model";

export const REVIEW_HEADINGS: { id: string; label: string }[] = [
  { id: "milestones", label: "Significant milestones" },
  { id: "answered", label: "Answered prayers" },
  { id: "completed", label: "Things I completed" },
  { id: "created", label: "Things I created" },
  { id: "obedience", label: "Acts of obedience" },
  { id: "grew", label: "Ways I grew" },
  { id: "character", label: "Revelations of God's character" },
  { id: "prophetic", label: "Recurring prophetic themes" },
  { id: "scriptures", label: "Significant scriptures" },
  { id: "lessons", label: "Lessons from the season" },
  { id: "unfinished", label: "Unfinished assignments" },
  { id: "forward", label: "What I am carrying forward" },
];

export const REVIEW_STYLES: { id: string; label: string; style: DesignStyleId }[] = [
  { id: "yearbook", label: "Yearbook", style: "annual-yearbook" },
  { id: "magazine", label: "Magazine", style: "luxury-editorial" },
  { id: "scrapbook", label: "Scrapbook", style: "modern-scrapbook" },
  { id: "devotional", label: "Editorial devotional", style: "classic-memorial" },
  { id: "minimal", label: "Minimalist testimony collection", style: "minimalist-photo" },
  { id: "keepsake", label: "Photo-heavy keepsake", style: "vintage-keepsake" },
  { id: "journal", label: "Traditional journal", style: "clean-print" },
];

export type Review = Record<string, string>;

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** When it happened: the event date the person gave (as much as it says), else when it was captured. ISO yyyy-mm-dd. */
export function whenOf(e: MemorialEntry): string {
  const d = eventDate(e).toLowerCase();
  const y = /\b(19|20)\d{2}\b/.exec(d)?.[0];
  if (y) {
    const mi = MONTHS.findIndex((m) => d.includes(m.slice(0, 3)));
    const day = /\b(\d{1,2})(?:st|nd|rd|th)?\b/.exec(d.replace(y, ""))?.[1];
    const slash = /\b(\d{1,2})\/(\d{1,2})\/\d{2,4}\b/.exec(d);
    const m = slash ? Number(slash[1]) - 1 : mi;
    const dd = slash ? Number(slash[2]) : day ? Number(day) : 1;
    return `${y}-${String((m < 0 ? 0 : m) + 1).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  }
  return e.createdAt.slice(0, 10);
}

/** Entries that happened in the range (inclusive), oldest first. Archived ones are left out. */
export const entriesInRange = (entries: MemorialEntry[], from: string, to: string) =>
  entries.filter((e) => e.status !== "archived").filter((e) => { const w = whenOf(e); return (!from || w >= from) && (!to || w <= to); }).sort((a, b) => whenOf(a).localeCompare(whenOf(b)));

const has = (e: MemorialEntry, ...c: string[]) => c.some((x) => e.categories.includes(x));
const f = (e: MemorialEntry, id: string) => e.fields[id]?.value.trim() ?? "";
const lines = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].map((x) => `• ${x}`).join("\n");
const titled = (e: MemorialEntry, detail = "") => `${entryTitle(e)}${eventDate(e) ? ` (${eventDate(e)})` : ""}${detail ? ` — ${detail}` : ""}`;

/** Suggestions the studio can make by itself from the chosen entries: their titles, categories, scriptures and the fields I filled in. */
export function localReview(chosen: MemorialEntry[]): Review {
  const scriptures = new Map<string, number>();
  chosen.forEach((e) => approvedScriptures(e).forEach((s) => scriptures.set(s.ref.trim(), (scriptures.get(s.ref.trim()) ?? 0) + 1)));
  const themes = new Map<string, number>();
  chosen.filter((e) => e.prophetic || has(e, "Prophetic Fulfillment")).forEach((e) => e.categories.forEach((c) => themes.set(c, (themes.get(c) ?? 0) + 1)));
  return {
    milestones: lines(chosen.filter((e) => has(e, "Personal Milestone", "Ministry Milestone", "Education", "Business", "First-Time Experience") || e.layout === "year-of-done").map((e) => titled(e))),
    answered: lines(chosen.filter((e) => has(e, "Answered Prayer", "Provision", "Healing", "Deliverance", "Financial Breakthrough")).map((e) => titled(e, f(e, "prayingFor")))),
    completed: lines(chosen.filter((e) => has(e, "Completed Assignment") || e.layout === "it-is-finished").map((e) => titled(e, f(e, "accomplished")))),
    created: lines(chosen.filter((e) => has(e, "Creativity")).map((e) => titled(e))),
    obedience: lines(chosen.filter((e) => has(e, "Obedience") || f(e, "obeyed")).map((e) => titled(e, f(e, "obeyed")))),
    grew: lines(chosen.map((e) => f(e, "growth") || f(e, "learnedSelf"))),
    character: lines(chosen.map((e) => f(e, "learnedGod") || (e.prophetic && !e.prophetic.privateOnly ? e.prophetic.fields.learnedGod ?? "" : ""))),
    prophetic: lines([...themes].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}${n > 1 ? ` (${n} entries)` : ""}`)),
    scriptures: lines([...scriptures].sort((a, b) => b[1] - a[1]).map(([r]) => r)),
    lessons: lines(chosen.map((e) => f(e, "learnedSelf") && f(e, "growth") ? f(e, "learnedSelf") : "")),
    unfinished: lines(chosen.filter((e) => e.status === "still-unfolding" || f(e, "unfinished")).map((e) => titled(e, f(e, "unfinished")))),
    forward: lines(chosen.map((e) => f(e, "future"))),
  };
}

/** The ChatGPT round trip: suggestions under the twelve headings, from the chosen entries' words only. */
export function reviewPrompt(chosen: MemorialEntry[], season: string): string {
  const body = chosen.map((e, i) => `--- ENTRY ${i + 1}: ${entryTitle(e)}${eventDate(e) ? ` (${eventDate(e)})` : ""}\nCategories: ${e.categories.join(", ") || "none"}\nScriptures: ${approvedScriptures(e).map((s) => s.ref).join("; ") || "none"}\n${storyText(e)}`).join("\n\n");
  return `Below are memorials from my journal for ${season || "this season"}: what God has done in my life, in my own words.

Help me review the season. Under each heading below, list what is ALREADY in these entries. Do not invent anything: no events, feelings, outcomes, scriptures or spiritual meaning I did not write, and do not write anything as if God is speaking. If nothing fits a heading, write "—".

Use exactly this form, one heading per line, then its points as "• " lines:
${REVIEW_HEADINGS.map((h) => `${h.label}:`).join("\n")}

${body}`;
}

/** Read ChatGPT's answer back (headings it can't find stay empty; a "—" means nothing). */
export function parseReview(answer: string): Review {
  const out: Review = {};
  let cur: string | null = null;
  const buf: Record<string, string[]> = {};
  for (const raw of answer.split(/\r?\n/)) {
    const line = raw.replace(/^\s*[#*]+\s*|\*\*/g, "").trim();
    const h = REVIEW_HEADINGS.find((x) => line.toLowerCase().replace(/[’]/g, "'").startsWith(x.label.toLowerCase()));
    if (h) {
      cur = h.id;
      buf[cur] = [];
      const rest = line.slice(h.label.length).replace(/^\s*:\s*/, "").trim();
      if (rest && rest !== "—" && rest !== "-") buf[cur].push(rest);
      continue;
    }
    if (cur && line && line !== "—" && line !== "-") buf[cur].push(line.replace(/^[-•*]\s*/, "• "));
  }
  for (const [k, v] of Object.entries(buf)) out[k] = v.map((x) => (x.startsWith("• ") ? x : `• ${x}`)).join("\n");
  return out;
}

/** Collage suggestions: the chosen entries' own pictures, one from each entry first, then the rest, up to `max`. */
export function collageSuggestions(chosen: MemorialEntry[], max = 12): MemorialMedia[] {
  const rounds: MemorialMedia[] = [];
  const most = Math.max(0, ...chosen.map((e) => e.media.length));
  for (let r = 0; r < most && rounds.length < max; r++) for (const e of chosen) if (e.media[r] && rounds.length < max) rounds.push(e.media[r]);
  return rounds;
}

/** The recap memorial: the reviewed headings as a structured reflection, on a Year of Done page with the collage. */
export function recapEntry(review: Review, season: string, pictures: MemorialMedia[], range: { from: string; to: string }): MemorialEntry {
  const structured = REVIEW_HEADINGS.filter((h) => (review[h.id] ?? "").trim()).map((h) => ({ heading: h.label, text: review[h.id].trim() }));
  const text = structured.map((s) => `${s.heading}\n${s.text}`).join("\n\n");
  return newEntry({
    title: season.trim() ? `My Year With God — ${season.trim()}` : "My Year With God",
    status: "ready-to-design", step: 6, style: "structured", structured,
    sources: [{ id: "review", kind: "typed", text, addedAt: new Date().toISOString() }],
    fields: { eventDate: { value: [range.from, range.to].filter(Boolean).join(" – "), origin: "mine" } },
    categories: ["Personal Milestone"], layout: "year-of-done",
    media: pictures.map((m) => ({ ...m, id: `${m.id}-recap` })),
    design: { milestone: /\b(19|20)\d{2}\b/.exec(season)?.[0] ?? "" },
  } as Partial<MemorialEntry>);
}

/** The book: cover, contents, the recap, a divider, then the memorials chosen (in date order). */
export function reviewBook(recap: MemorialEntry, chosen: MemorialEntry[], season: string, style: DesignStyleId): MemorialBook {
  const b = newBook({ title: recap.title, subtitle: "A year of remembering what God has done", style });
  const cover = recap.media[0] ? [{ ...recap.media[0], id: `${recap.media[0].id}-cover` }] : [];
  const ordered = [...chosen].sort((a, c) => whenOf(a).localeCompare(whenOf(c)));
  return {
    ...b,
    entries: [recap.id, ...ordered.map((e) => e.id)],
    items: [
      { id: "cover", kind: "cover", media: cover },
      { id: "contents", kind: "contents", title: "Contents" },
      { id: `entry-${recap.id}`, kind: "entry", entryId: recap.id },
      { id: "memorials", kind: "divider", title: "The Memorials", subtitle: season },
      ...ordered.map((e) => ({ id: `entry-${e.id}`, kind: "entry" as const, entryId: e.id })),
      { id: "back", kind: "back-cover", text: "Remember the wonders He has done. (Psalm 105:5)" },
    ],
  };
}
