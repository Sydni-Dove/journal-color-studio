/**
 * Encourage Yourself (spec §10): "David encouraged himself in the LORD his God" (1 Samuel 30:6, KJV), remembering the
 * lion and the bear before Goliath (1 Samuel 17:34–37).
 *
 * The person names what they are facing (or picks an area of life); this finds their OWN earlier memorials that speak to
 * it, from the categories they approved and the words they actually wrote. Nothing is invented: no new testimony, no
 * promise of an outcome, no words presented as God's. The page it prints is made only of their entries.
 */
import type { MemorialBook, MemorialEntry } from "./model";
import { approvedScriptures, entryTitle, newBook, originalText, storyText } from "./model";

/** Areas of life to choose from, each with the categories and words that point to it. */
export const ENCOURAGE_AREAS: { id: string; label: string; categories: string[]; words: string[] }[] = [
  { id: "fear", label: "Fear", categories: ["Overcoming Fear", "Deliverance", "Healing"], words: ["fear", "afraid", "anxious", "anxiety", "worried", "scared", "panic", "courage", "peace"] },
  { id: "provision", label: "Provision", categories: ["Provision", "Financial Breakthrough", "Unexpected Blessing", "Answered Prayer"], words: ["provision", "provided", "money", "bill", "rent", "paid", "debt", "check", "income", "supply", "need"] },
  { id: "business", label: "Business", categories: ["Business", "Completed Assignment", "Creativity"], words: ["business", "client", "customer", "launch", "sales", "shop", "company", "brand", "product", "contract"] },
  { id: "calling", label: "Calling", categories: ["Ministry Milestone", "Prophetic Fulfillment", "Completed Assignment"], words: ["calling", "called", "assignment", "purpose", "mandate", "ministry", "sent"] },
  { id: "obedience", label: "Obedience", categories: ["Obedience", "Spiritual Growth"], words: ["obey", "obeyed", "obedience", "yes", "surrender", "instruction", "told me to"] },
  { id: "parenting", label: "Parenting", categories: ["Family"], words: ["son", "daughter", "child", "children", "kids", "parent", "mother", "father", "baby"] },
  { id: "ministry", label: "Ministry", categories: ["Ministry Milestone", "Prophetic Fulfillment", "Divine Appointment"], words: ["ministry", "church", "prayed for", "prophesied", "worship", "teach", "preach", "word for"] },
  { id: "confidence", label: "Confidence", categories: ["Overcoming Fear", "First-Time Experience", "Personal Milestone"], words: ["confidence", "confident", "bold", "boldness", "first time", "qualified", "enough"] },
  { id: "completing", label: "Completing assignments", categories: ["Completed Assignment", "Creativity", "Education"], words: ["finished", "completed", "done", "published", "graduated", "launched", "it is finished"] },
  { id: "discouragement", label: "Discouragement", categories: ["Answered Prayer", "Deliverance", "Spiritual Growth"], words: ["discouraged", "tired", "weary", "hopeless", "give up", "strength", "lifted", "encouraged"] },
  { id: "waiting", label: "Waiting on God", categories: ["Answered Prayer", "Prophetic Fulfillment"], words: ["wait", "waiting", "waited", "season", "delay", "timing", "finally", "years"] },
];

export type EncourageMatch = { entry: MemorialEntry; score: number; because: string[] };

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'");
const STOP = new Set("the a an and or but of to in on for with at by from is am are was were be been it this that my me i we our you your he she they them his her what when how so as not no do did have has had will would can could just about into over".split(" "));

/** The words of the entry that can match: everything the person wrote for it (never the prophetic record kept private). */
function contentOf(e: MemorialEntry): string {
  const p = e.prophetic && !e.prophetic.privateOnly ? Object.values(e.prophetic.fields).join(" ") : "";
  const updates = (e.updates ?? []).map((u) => u.text).join(" ");
  return norm([entryTitle(e), originalText(e), storyText(e), e.reflection ?? "", Object.values(e.fields).map((f) => f.value).join(" "), p, updates, e.media.map((m) => m.caption).join(" ")].join(" "));
}

/**
 * Earlier memorials that speak to what I'm facing: an area (its categories and words) and/or my own words. Ranked by
 * approved categories first, then words that actually appear in the entry. Archived entries are left out.
 */
export function findEncouragement(entries: MemorialEntry[], opts: { area?: string; text?: string }): EncourageMatch[] {
  const area = ENCOURAGE_AREAS.find((a) => a.id === opts.area);
  const typed = norm(opts.text ?? "").split(/[^a-z0-9']+/).filter((w) => w.length > 2 && !STOP.has(w));
  const out: EncourageMatch[] = [];
  for (const e of entries) {
    if (e.status === "archived") continue;
    const body = contentOf(e);
    if (!body.trim()) continue;
    let score = 0;
    const because: string[] = [];
    for (const c of area?.categories ?? []) if (e.categories.includes(c)) { score += 3; because.push(c); }
    for (const w of area?.words ?? []) if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(body)) { score += 1; because.push(`“${w}”`); }
    for (const w of typed) {
      if (e.categories.some((c) => norm(c).includes(w))) { score += 2; because.push(w); }
      else if (new RegExp(`\\b${w}`).test(body)) { score += 1; because.push(`“${w}”`); }
    }
    if (score > 0) out.push({ entry: e, score: score + (e.favorite ? 0.5 : 0), because: [...new Set(because)].slice(0, 6) });
  }
  return out.sort((a, b) => b.score - a.score || b.entry.updatedAt.localeCompare(a.entry.updatedAt));
}

/** What the person wrote they learned (their own words only), for the encouragement view. */
export function learnedOf(e: MemorialEntry): string {
  const f = (id: string) => e.fields[id]?.value.trim() ?? "";
  const structured = e.structured?.find((x) => /learned about god|trust him for/i.test(x.heading))?.text.trim() ?? "";
  const p = e.prophetic && !e.prophetic.privateOnly ? (e.prophetic.fields.learnedGod ?? "").trim() : "";
  return [f("learnedGod"), f("learnedSelf"), f("growth"), structured, p].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join("\n\n");
}

/** Scriptures the person recorded (approved). */
export const scripturesOf = (e: MemorialEntry) => approvedScriptures(e).map((s) => s.ref.trim());

/**
 * A printable encouragement book: a title page naming what I'm facing, then the memorials I chose, as they are.
 * (A book that isn't saved unless the person keeps it.)
 */
export function encouragementBook(chosen: MemorialEntry[], facing: string, over: Partial<MemorialBook> = {}): MemorialBook {
  const b = newBook({ title: "Encourage Yourself", subtitle: facing.trim() ? `Remembering God's faithfulness · ${facing.trim()}` : "Remembering God's faithfulness", ...over });
  return {
    ...b,
    entries: chosen.map((e) => e.id),
    items: [
      { id: "title", kind: "title" },
      { id: "remember", kind: "dedication", text: "“But David encouraged himself in the LORD his God.”\n1 Samuel 30:6 (KJV)" },
      ...chosen.map((e) => ({ id: `entry-${e.id}`, kind: "entry" as const, entryId: e.id })),
    ],
  };
}
