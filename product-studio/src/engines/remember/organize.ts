/**
 * Step 2 and 3 helpers: understand and organize an entry, and other writing styles — never inventing anything.
 *
 *   localReading     what the studio can read in my own words by itself: dates, Scripture references (both "mine",
 *                    they are in my words) and categories that my words point to ("suggested", to approve).
 *   organizePrompt   a prompt for ChatGPT (the studio's existing round trip: no paid service) asking it to sort my
 *                    words into the fields, marking each value as quoted from me, suggested, or unclear.
 *   parseOrganized   reads ChatGPT's answer back into fields + scripture suggestions; anything it can't read is ignored.
 *   stylePrompt      a prompt for one writing style (Lightly Edited, Polished Story, Structured Reflection).
 *
 * My original words are never changed: suggestions only fill fields, and every field can be edited, removed or skipped.
 */
import { findReferences } from "../coloringBook/scripture";
import { DEFAULT_CATEGORIES, FIELDS, type FieldOrigin, type FieldValue, type Scripture, type WritingStyle } from "./model";

const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec";
const DATE = new RegExp(`\\b(?:(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|(?:${MONTHS})\\s+\\d{4}|\\d{1,2}/\\d{1,2}/\\d{2,4}|in\\s+(?:19|20)\\d{2})\\b`, "i");

/** Words that point to a category (suggestions only; I choose). */
const CATEGORY_WORDS: [string, RegExp][] = [
  ["Answered Prayer", /\b(answered|prayed for|prayer was)\b/i],
  ["Provision", /\b(provid|provision|paid|payment|money|\$\d|funds?|bill)\w*/i],
  ["Obedience", /\b(obey|obedien|said yes|told me to|he told me)\w*/i],
  ["Overcoming Fear", /\b(afraid|fear|scared|nervous|anxious)\w*/i],
  ["Spiritual Growth", /\b(grew|growth|matur|stretch)\w*/i],
  ["Healing", /\b(heal|healed|healing|sick|surgery|diagnos)\w*/i],
  ["Deliverance", /\b(deliver|deliverance|set free|bondage|stronghold)\w*/i],
  ["Ministry Milestone", /\b(minist|preach|message|sermon|conference|bootcamp|retreat)\w*/i],
  ["Family", /\b(family|husband|wife|mother|father|daughter|son|children)\b/i],
  ["Parenting", /\b(daughter|son|my (?:child|kids?|children))\b/i],
  ["Business", /\b(business|llc|company|client|customer|sales)\b/i],
  ["Education", /\b(graduat|degree|diploma|university|college|school|class)\w*/i],
  ["Financial Breakthrough", /\b(debt|breakthrough|raise|income)\b/i],
  ["Creativity", /\b(wrote|book|design|create|art|song)\w*/i],
  ["Completed Assignment", /\b(finished|completed|done|accomplished)\b/i],
  ["Divine Appointment", /\b(stranger|cashier|met (?:a|someone)|appointment)\b/i],
  ["First-Time Experience", /\b(first time|for the first)\b/i],
];

export type LocalReading = { fields: Record<string, FieldValue>; scriptures: Scripture[]; categories: string[] };

export function localReading(text: string): LocalReading {
  const fields: Record<string, FieldValue> = {};
  const date = DATE.exec(text)?.[0];
  if (date) fields.eventDate = { value: date.replace(/^in\s+/i, ""), origin: "mine" };
  const scriptures: Scripture[] = findReferences(text).map((ref) => ({ ref, why: "In my own words.", origin: "mine", approved: true }));
  const categories = CATEGORY_WORDS.filter(([, re]) => re.test(text)).map(([c]) => c).filter((c) => DEFAULT_CATEGORIES.includes(c));
  return { fields, scriptures, categories };
}

const fieldList = FIELDS.map((f) => `${f.label}`).join("\n");

export function organizePrompt(text: string): string {
  return `I keep a Book of Remembrance: memorials of what God has done in my life. Below is one experience, in my own words (it may be a transcript of me speaking).

Sort what is ALREADY in my words into these fields. Do not invent anything: no events, feelings, dates, names or spiritual meaning I did not say.

${fieldList}

For each field, write ONE line in exactly this form:
Field name [mine]: the value
Use [mine] only when the value is my own words (quote me). Use [suggested] for a short summary or title you propose from what I said. Use [unclear] when I touch on it but it isn't clear. Leave out any field I didn't speak to.

Then, if a Bible passage relates to what I said, add up to three lines in this form (references only, no verse text):
Scripture [suggested]: Psalm 77:11 — why it relates, in one sentence

Then a line:
Categories [suggested]: up to three from this list: ${DEFAULT_CATEGORIES.join(", ")}

Never describe anything as fulfilled, confirmed or spoken by God unless I said so.

MY WORDS:
${text}`;
}

const byLabel = new Map(FIELDS.flatMap((f) => [[f.label.toLowerCase(), f.id], [f.id.toLowerCase(), f.id]] as const));

export type Organized = { fields: Record<string, FieldValue>; scriptures: Scripture[]; categories: string[] };

/** Reads the answer back. Lines it can't read are skipped; nothing is guessed. */
export function parseOrganized(answer: string): Organized {
  const fields: Record<string, FieldValue> = {};
  const scriptures: Scripture[] = [];
  let categories: string[] = [];
  for (const raw of answer.split("\n")) {
    const line = raw.replace(/^[\s*\-•#]+/, "").replace(/\*\*/g, "").trim();
    const m = /^([^:[\]]+?)\s*\[(mine|suggested|unclear)\]\s*:\s*(.+)$/i.exec(line);
    if (!m) continue;
    const label = m[1].trim().toLowerCase(), origin = m[2].toLowerCase() as FieldOrigin, value = m[3].trim();
    if (!value) continue;
    if (label === "scripture" || label === "scriptures") {
      const [ref, ...why] = value.split(/\s+[—–-]\s+/);
      const clean = findReferences(ref)[0];
      if (clean) scriptures.push({ ref: clean, why: why.join(" — ").trim(), origin, approved: origin === "mine" });
      continue;
    }
    if (label === "categories" || label === "category") {
      categories = value.split(/[,;]/).map((x) => x.trim()).filter((x) => DEFAULT_CATEGORIES.some((c) => c.toLowerCase() === x.toLowerCase())).map((x) => DEFAULT_CATEGORIES.find((c) => c.toLowerCase() === x.toLowerCase())!);
      continue;
    }
    const id = byLabel.get(label);
    if (id) fields[id] = { value, origin };
  }
  return { fields, scriptures, categories };
}

/** Reflection headings for Structured Reflection (optional; empty ones never print). */
export const REFLECTION_HEADINGS = ["What happened", "What I was praying for", "How I obeyed", "What changed", "What I learned about God", "What I can trust Him for going forward"];

export function stylePrompt(style: Exclude<WritingStyle, "original">, text: string): string {
  const how =
    style === "light"
      ? "Correct only obvious grammar, spelling and transcription errors. Keep my words, my order, my voice and every detail. Do not add or remove anything."
      : style === "polished"
        ? "Make it easier to read as a story (paragraphs, smoother sentences) without changing the meaning, adding details, or adding spiritual interpretation I didn't give."
        : `Organize my words under these headings (leave out a heading I said nothing about), using my own words as much as possible:\n${REFLECTION_HEADINGS.join("\n")}\nWrite each heading on its own line in capitals, then my words under it.`;
  return `This is a testimony from my Book of Remembrance, in my own words. ${how}\n\nReturn only the text.\n\nMY WORDS:\n${text}`;
}

/** Structured Reflection from a pasted answer: capital-letter lines are headings, the lines under them their text. */
export function parseStructured(answer: string): { heading: string; text: string }[] {
  const out: { heading: string; text: string }[] = [];
  for (const raw of answer.split("\n")) {
    const line = raw.replace(/\*\*/g, "").replace(/^#+\s*/, "").trim();
    if (!line) continue;
    if (line.length < 70 && /[A-Z]/.test(line) && line === line.toUpperCase()) out.push({ heading: line.replace(/:$/, ""), text: "" });
    else if (out.length) out[out.length - 1].text = [out[out.length - 1].text, line].filter(Boolean).join("\n");
    else out.push({ heading: "", text: line });
  }
  return out;
}
