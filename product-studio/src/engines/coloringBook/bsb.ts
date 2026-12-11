/**
 * BSB (Berean Standard Bible), from the official text file published at bereanbible.com/bsb.txt, kept unchanged in
 * public/bible/bsb.txt. The BSB was dedicated to the public domain on April 30, 2023: every use is free, commercial
 * print included. Wording is only ever read from that file, never typed, edited or paraphrased here.
 *
 * Psalm titles: the official file puts a psalm's title inside verse 1 ("A Psalm of David. The LORD is my shepherd…");
 * printed BSB Bibles show it as a heading above the psalm. By default the title is left out of verse 1, removed only
 * when the verse starts with that psalm's exact title (bsbPsalmTitles.json, checked against the file by tests).
 */
import PSALM_TITLES from "./bsbPsalmTitles.json";

export type BsbText = Map<string, string>;

/** "Book C:V" → wording, from the official tab-separated file. */
export function parseBsb(raw: string): BsbText {
  const out: BsbText = new Map();
  for (const line of raw.replace(/^﻿/, "").split(/\r?\n/)) {
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    const key = line.slice(0, tab);
    if (/^.+ \d+:\d+$/.test(key)) out.set(key, line.slice(tab + 1));
  }
  return out;
}

/** The file's book names differ from Product Studio's in two places. */
const BOOK_IN_FILE: Record<string, string> = { Psalms: "Psalm", "Song of Songs": "Song of Solomon" };

export const BSB_URL = `${import.meta.env?.BASE_URL ?? "/"}bible/bsb.txt`;

let cache: Promise<BsbText> | null = null;
let loaded: BsbText | null = null;
/** The BSB text once loaded (null until then): lets the export check compare wording without waiting. */
export const bsbIfLoaded = () => loaded;
/** Load the file once (4 MB, only when BSB wording is first needed). */
export function loadBsb(fetcher: typeof fetch = fetch): Promise<BsbText> {
  if (!cache) {
    cache = fetcher(BSB_URL).then(async (res) => {
      if (!res.ok) throw new Error(`BSB text answered ${res.status}`);
      loaded = parseBsb(await res.text());
      return loaded;
    });
    cache.catch(() => { cache = null; });
  }
  return cache;
}
/** For tests. */
export const resetBsbCache = () => { cache = null; loaded = null; };

/** True when the wording is the BSB's for the reference, letter for letter (with or without a psalm's title). */
export function isExactBsb(bsb: BsbText, ref: string, text: string): boolean {
  const t = text.trim();
  const a = lookupBsb(bsb, ref), b = lookupBsb(bsb, ref, { psalmTitle: true });
  return (a.ok && a.text === t) || (b.ok && b.text === t);
}

export type BsbLookup = { ok: true; text: string; reference: string } | { ok: false; reason: string };

/**
 * The exact BSB wording of a reference in Product Studio's form ("Psalm 23:1", "Psalms 23:1-3", "John 3:16, 18").
 * Verses are joined with a single space. Every verse must exist, or nothing is returned.
 */
export function lookupBsb(bsb: BsbText, ref: string, opts: { psalmTitle?: boolean } = {}): BsbLookup {
  const m = /^(.+?)\s+(\d+):\s*([\d\s,–-]+)$/.exec(ref.trim());
  if (!m) return { ok: false, reason: `“${ref}” isn't a reference Product Studio can read. Check it.` };
  const book = BOOK_IN_FILE[m[1]] ?? m[1];
  const chapter = +m[2];
  const verses: number[] = [];
  for (const part of m[3].replace(/–/g, "-").split(",")) {
    const [a, b] = part.split("-").map((x) => parseInt(x.trim(), 10));
    if (!a) continue;
    const end = b && b >= a ? b : a;
    for (let v = a; v <= end; v++) if (!verses.includes(v)) verses.push(v);
  }
  if (!verses.length) return { ok: false, reason: `“${ref}” has no verse number. Check the reference.` };
  const parts: string[] = [];
  for (const v of verses) {
    let text = bsb.get(`${book} ${chapter}:${v}`);
    if (text === undefined) return { ok: false, reason: `“${ref}” wasn't found in the BSB (no ${book} ${chapter}:${v}). Check the reference.` };
    if (book === "Psalm" && v === 1 && !opts.psalmTitle) text = withoutPsalmTitle(chapter, text);
    parts.push(text);
  }
  return { ok: true, text: parts.join(" "), reference: ref };
}

/** Psalm N:1 without its title, only when it starts with that exact title. */
export function withoutPsalmTitle(psalm: number, verse1: string): string {
  const title = (PSALM_TITLES as Record<string, string>)[String(psalm)];
  return title && verse1.startsWith(`${title} `) ? verse1.slice(title.length + 1) : verse1;
}
