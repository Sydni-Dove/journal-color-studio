/**
 * THE FEELER JOURNAL pack: the journal's words, its cover and its watercolor corners.
 *
 * They are Sydni's and this repository is public, so none of them is committed here. She keeps one file,
 * the pack (JSON: the content below plus the three images as data URLs), and adds it to the studio once on
 * each device; it is kept in this browser's IndexedDB. The studio itself carries only the layout.
 */
import type { FeelerSection } from "./plan";

export type TeachingBlock =
  | { type: "heading"; text: string }
  | { type: "para"; text: string }
  | { type: "cards"; items: { title: string; question: string; text: string }[] }
  | { type: "steps"; items: { title: string; text: string }[] }
  | { type: "callout"; label: string; text: string };

export type FeelerTemplateId = "record" | "brainstorm" | "interpretation" | "application" | "revisit" | "prayer" | "free" | "map";

export type FeelerSample = {
  title: string; kicker: string; entryTitle: string; howItCame: string;
  record: string[]; brainstorm: string[]; interpretation: string;
  application: { purposes: string; intended: string; done: string };
  revisit: { label: string; text: string }[];
  takeaway: string; learned: string; feedback: string;
  marks: Record<string, string[]>;
};

/** Every word printed in the interior. */
export type FeelerContent = {
  BRAND: { title: [string, string]; subtitle: string; tagline: string; maker: string; footer: string; titleVerse: { text: string; ref: string } };
  INTERIOR_GUIDE: {
    title: string; kicker: string; intro: string; insideHeading: string; inside: string; specsHeading: string; specs: [string, string][]; openLabel: string; open: string;
    /** The "Color" spec line for each color choice (replaces the one in `specs`). */
    colorText?: Partial<Record<"plum" | "original" | "orange", string>>;
    /** Any spec line by its label, per color version (e.g. "Writing lines" for plum and orange); wins over `colorText`. */
    specsByColors?: Partial<Record<"plum" | "original" | "orange", Record<string, string>>>;
  };
  FOUNDATIONS: { title: string; kicker: string; intro: string; verses: [string, string, string][]; notice: string };
  TEACHING: { title: string; kicker: string; blocks: TeachingBlock[] }[];
  HOW_TO_USE: { title: string; kicker: string; intro: string; steps: [string, string, string][]; flowLabel: string; flow: string };
  CORROBORATION: string;
  GUIDELINES: { title: string; kicker: string; items: [string, string][]; calloutLabel: string; firstHeading: string; first: string };
  DIVIDERS: Record<"samples" | "guided" | "templates", { kicker: string; title: string; subtitle: string; paras: string[]; specs: [string, string][] }>;
  SECTIONS: Record<FeelerSection, { title: string; question: string; intro: string; prompts: string[]; next?: { label: string; text: string } }>;
  HOW_IT_CAME: string[];
  PURPOSES: string[];
  REVIEW: { title: string; kicker: string; processHeading: string; process: string[]; processNote: string; takeaway: [string, string]; learned: [string, string] };
  WHERE: { title: string; heading: string; kicker: string; intro: string; updated: string; groups: { title: string; hint: string; multi: boolean; options: string[] }[]; feedback: [string, string] };
  SAMPLES: Record<"1" | "2", FeelerSample>;
  TRACKERS: Record<"discernment" | "pattern", { title: string; kicker: string; columns: [string, number][]; legend: [string, string][]; note: string }>;
  SEASON: { title: string; kicker: string; top: string[][]; counts: string[]; patternsHeading: string; patterns: string[]; noticing: [string, string]; note: string };
  PATTERNS: { title: string; kicker: string; fields: string[]; consider: string[] }[];
  TEMPLATES: Record<FeelerTemplateId, { title: string; kicker: string; extra?: string; grid?: "lines" | "dots" }>;
  /** Small printed labels: field names, "Continued", the margin-note label, and so on. */
  LABELS: {
    continued: string; marginNotes: string; next: string; possiblePurposes: string; intendedResponse: string; whatIHaveDone: string;
    entryTitle: string; entryNo: string; dateOfExperience: string; dateRecorded: string; date: string; howItCame: string;
    entryNoFooter: string; consider: string; prototypeNote: string; sampleApplicationQuestion: string;
  };
};

export type FeelerPack = {
  kind: "feeler-journal-pack";
  version: 1;
  content: FeelerContent;
  /**
   * Data URLs (PNG or JPEG). The cover is the 8.5 × 11 in art; the corners are the cover's purple, and the
   * `…Original` corners the original wine watercolor (optional: packs before Dec 4 don't have them), and the
   * `…Orange` corners the violet, magenta and orange art (Dec 5; optional).
   */
  images: {
    cover: string; cornerTop: string; cornerBottom: string;
    cornerTopOriginal?: string; cornerBottomOriginal?: string; cornerTopOrange?: string; cornerBottomOrange?: string;
  };
};

const CONTENT_KEYS: (keyof FeelerContent)[] = [
  "BRAND", "INTERIOR_GUIDE", "FOUNDATIONS", "TEACHING", "HOW_TO_USE", "CORROBORATION", "GUIDELINES", "DIVIDERS", "SECTIONS",
  "HOW_IT_CAME", "PURPOSES", "REVIEW", "WHERE", "SAMPLES", "TRACKERS", "SEASON", "PATTERNS", "TEMPLATES", "LABELS",
];

/** Reads a pack file's text; throws a plain message when it isn't one. */
export function parsePack(text: string): FeelerPack {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a Feeler Journal pack (it isn't JSON).");
  }
  const p = data as Partial<FeelerPack> | null;
  if (!p || p.kind !== "feeler-journal-pack") throw new Error("That file isn't a Feeler Journal pack.");
  if (p.version !== 1) throw new Error("This Feeler Journal pack is from a newer studio. Reload the page and try again.");
  const missing = CONTENT_KEYS.filter((k) => !p.content || (p.content as Record<string, unknown>)[k] === undefined);
  if (missing.length) throw new Error(`The pack is missing: ${missing.join(", ")}.`);
  for (const k of ["cover", "cornerTop", "cornerBottom"] as const) {
    if (typeof p.images?.[k] !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(p.images[k])) throw new Error(`The pack's ${k} image is missing.`);
  }
  for (const k of ["cornerTopOriginal", "cornerBottomOriginal", "cornerTopOrange", "cornerBottomOrange"] as const) {
    const v = p.images?.[k];
    if (v !== undefined && (typeof v !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(v))) throw new Error(`The pack's ${k} image isn't a picture.`);
  }
  return p as FeelerPack;
}

/* ───────────── kept on this device (IndexedDB; a pack is a few MB, too big for localStorage) ───────────── */

const DB = "dove-product-studio-feeler";
const STORE = "pack";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => { resolve(req.result as T); db.close(); };
    req.onerror = () => { reject(req.error); db.close(); };
  }));
}

export async function loadSavedPack(): Promise<FeelerPack | null> {
  try {
    const text = await tx<string | undefined>("readonly", (s) => s.get("current"));
    return text ? parsePack(text) : null;
  } catch {
    return null;
  }
}

export const savePack = (text: string) => tx<IDBValidKey>("readwrite", (s) => s.put(text, "current"));
export const forgetPack = () => tx<undefined>("readwrite", (s) => s.delete("current"));
