/**
 * REMEMBER — memorial entries and the books they go into (Phase 1: the personal memorial builder).
 *
 *   Entry   one experience with God: what was captured (typed, pasted, a document, a recording and its transcript),
 *           kept exactly as it came in; the organized fields (each marked as my own words, a suggestion, or unclear);
 *           the story as it will print, in the writing style chosen (the original always kept beside it);
 *           categories, scriptures (suggested ones need approval), pictures, the chosen page layout and its status.
 *   Book    a titled volume: an ordered list of entries (by id — one entry can be in many books without being
 *           copied), its size, palette and fonts. A book becomes an ordinary Product Studio project (assemble.ts):
 *           the editor customizes it and the existing export prints it.
 *
 * Personal content stays in the entry; nothing here is shared with blank commercial journals (a later phase).
 */
export type EntryStatus = "captured" | "in-reflection" | "still-unfolding" | "ready-to-design" | "memorialized" | "published" | "archived";
export const STATUSES: { id: EntryStatus; label: string }[] = [
  { id: "captured", label: "Captured" },
  { id: "in-reflection", label: "In Reflection" },
  { id: "still-unfolding", label: "Still Unfolding" },
  { id: "ready-to-design", label: "Ready to Design" },
  { id: "memorialized", label: "Memorialized" },
  { id: "published", label: "Published to Personal Book" },
  { id: "archived", label: "Archived" },
];

export const DEFAULT_CATEGORIES = [
  "Answered Prayer", "Provision", "Obedience", "Overcoming Fear", "Spiritual Growth", "Healing", "Deliverance", "Ministry Milestone",
  "Family", "Parenting", "Marriage", "Business", "Education", "Financial Breakthrough", "Creativity", "Completed Assignment",
  "Prophetic Fulfillment", "Divine Appointment", "God’s Character", "Unexpected Blessing", "First-Time Experience", "Personal Milestone",
  "Gratitude", "Still Unfolding",
];

/** How something came in. Every source is kept exactly as received. */
export type CaptureSource = {
  id: string;
  kind: "typed" | "pasted" | "document" | "recording" | "audio-upload" | "transcript";
  /** File name (documents, audio). */
  name?: string;
  /** The words exactly as received (a recording: what was dictated while recording, or a transcript added later). */
  text: string;
  /** A recording or uploaded audio: the original file, kept on this device by its content id (never changed). */
  audioId?: string;
  audioMime?: string;
  /** A transcript made by a transcription service (not typed by the person): shown as such, editable, never mixed with typed words. */
  machine?: boolean;
  /** The recording a machine transcript was made from. */
  fromSourceId?: string;
  /** Which service made it ("groq-whisper", "gemini"). */
  provider?: string;
  /** The person has read and corrected the machine transcript. */
  checked?: boolean;
  /** A spoken answer to one question in step 2 (a field id): its words live in that field, so they aren't counted again. */
  answerFor?: string;
  addedAt: string;
};

/** Where a field's value came from: my own words, a suggestion (AI or the studio's own reading) to approve, or not clear. */
export type FieldOrigin = "mine" | "suggested" | "unclear";
export type FieldValue = { value: string; origin: FieldOrigin };

export const FIELDS: { id: string; label: string }[] = [
  { id: "eventDate", label: "Event date" }, { id: "recordingDate", label: "Recording date" }, { id: "title", label: "Title" },
  { id: "season", label: "Season" }, { id: "areaOfLife", label: "Area of life" }, { id: "whatHappened", label: "What happened" },
  { id: "backstory", label: "Relevant backstory" }, { id: "prayingFor", label: "What I was previously praying for" },
  { id: "godSpoke", label: "What I believed God had spoken" }, { id: "obstacles", label: "Obstacles or fears" },
  { id: "responded", label: "How I responded" }, { id: "obeyed", label: "How I obeyed" }, { id: "changed", label: "What changed" },
  { id: "accomplished", label: "What I believe God accomplished" }, { id: "learnedGod", label: "What I learned about God" },
  { id: "learnedSelf", label: "What I learned about myself" }, { id: "growth", label: "Spiritual growth" },
  { id: "scriptures", label: "Related scriptures" }, { id: "connections", label: "Connections to earlier experiences" },
  { id: "future", label: "Future implications" }, { id: "unfinished", label: "What remains unfinished" },
  { id: "memorialName", label: "Possible memorial name" },
];

export type WritingStyle = "original" | "light" | "polished" | "structured";
export const WRITING_STYLES: { id: WritingStyle; label: string; hint: string }[] = [
  { id: "original", label: "Original Words", hint: "My exact wording." },
  { id: "light", label: "Lightly Edited", hint: "Obvious grammar and transcription errors corrected; my voice kept." },
  { id: "polished", label: "Polished Story", hint: "Easier to read, the meaning unchanged." },
  { id: "structured", label: "Structured Reflection", hint: "Organized under reflection headings." },
];

export type Scripture = { ref: string; why: string; origin: FieldOrigin; approved: boolean };

/** A picture on the entry: the original file is never changed (edits are a crop, zoom and fit on the page). */
export type MemorialMedia = {
  id: string;
  /** The picture's content id in the device store (artwork store). */
  assetId: string;
  name: string;
  mime: "image/png" | "image/jpeg" | "image/webp";
  w: number;
  h: number;
  caption: string;
  kind: "photo" | "screenshot" | "document" | "certificate" | "receipt" | "flyer" | "book-cover" | "artwork" | "other";
  fit: "fill" | "fit";
  crop: { x: number; y: number; zoom: number };
  /** A rotated copy (90° steps) used on the page; the original stays as uploaded. */
  rotatedAssetId?: string;
  rotation?: 0 | 90 | 180 | 270;
};

export type MemorialLayoutId = "photo-celebration" | "full-testimony" | "provision-record" | "year-of-done" | "long-form" | "it-is-finished" | "god-spoke-it" | "victory-collage";
export type LayoutInfo = { id: MemorialLayoutId; name: string; hint: string; photos: [number, number]; story: "short" | "long" | "any" };
/** Phase 1 layouts (spec §7), each inspired by a page type in the original Memorial Book. */
export const MEMORIAL_LAYOUTS: LayoutInfo[] = [
  { id: "photo-celebration", name: "Photo Celebration", hint: "One or two large pictures, a title, date and short caption (the graduation page).", photos: [1, 2], story: "short" },
  { id: "full-testimony", name: "Full Testimony", hint: "A large picture or gallery above a long written testimony.", photos: [1, 3], story: "long" },
  { id: "provision-record", name: "Provision Record", hint: "Evidence (certificate, receipt, screenshot) beside the story of provision.", photos: [1, 3], story: "any" },
  { id: "year-of-done", name: "Year of Done", hint: "A magazine-style collage of what God helped me finish, with a reflection.", photos: [3, 8], story: "any" },
  { id: "long-form", name: "Long-Form Story", hint: "A picture beside a long story that continues onto more pages.", photos: [0, 1], story: "long" },
  { id: "it-is-finished", name: "It Is Finished", hint: "A large picture of what was completed (a book cover) with a reflection.", photos: [1, 1], story: "any" },
  { id: "god-spoke-it", name: "God Spoke It", hint: "A picture or flyer, the story, and a set-apart prophetic reflection.", photos: [0, 1], story: "long" },
  { id: "victory-collage", name: "Victory Collage", hint: "Three to twelve captioned pictures with an overarching reflection.", photos: [3, 12], story: "short" },
];
export const layoutInfo = (id: string) => MEMORIAL_LAYOUTS.find((l) => l.id === id) ?? MEMORIAL_LAYOUTS[1];

export type MemorialEntry = {
  id: string;
  title: string;
  status: EntryStatus;
  createdAt: string;
  updatedAt: string;
  /** The wizard step to resume at. */
  step: number;
  quick?: boolean;
  sources: CaptureSource[];
  fields: Record<string, FieldValue>;
  style: WritingStyle;
  /** Versions in the other writing styles (pasted back from the ChatGPT round trip, or typed). The original is the sources. */
  versions: Partial<Record<Exclude<WritingStyle, "original">, string>>;
  /** Structured Reflection: heading → my own text. */
  structured?: { heading: string; text: string }[];
  categories: string[];
  /** Categories ChatGPT suggested (shown as suggestions; only `categories` are chosen). */
  suggestedCategories?: string[];
  scriptures: Scripture[];
  /** A set-apart reflection (God Spoke It: the prophetic word or what I understood). */
  reflection?: string;
  media: MemorialMedia[];
  layout: MemorialLayoutId;
  /** Shown on the page. */
  showDate: boolean;
  showCategories: boolean;
  /** The three memorial collections it belongs to (optional filters, never restrictions). */
  collections?: CollectionId[];
  /** The page's DESIGN, kept apart from its words: the layout variation, editorial elements and saved overrides. */
  design?: EntryDesign;
  /** A Prophetic Milestone: the original word, what was reported afterwards and my reflection, each kept apart. */
  prophetic?: PropheticRecord;
  /** Dated additions written later (the original stays as it was). */
  updates?: DatedUpdate[];
  /** Other entries this one is connected to (by id). */
  related?: string[];
  /** Kept for Encourage Yourself (a favorite to return to). */
  favorite?: boolean;
  /** The memorial's own page project (Customize / Export this page): its style, and what was last generated into it. */
  page?: { style?: DesignStyleId; generated?: GeneratedState };
};

// ---------- Collections (refinement §8) ----------
export type CollectionId = "for" | "in" | "through";
export const COLLECTIONS: { id: CollectionId; label: string; hint: string; categories: string[] }[] = [
  { id: "for", label: "What God Did FOR Me", hint: "Provision, answered prayers, deliverance, protection, healing, opportunities and blessings.", categories: ["Answered Prayer", "Provision", "Healing", "Deliverance", "Financial Breakthrough", "Unexpected Blessing", "Divine Appointment", "Family", "Business", "Education"] },
  { id: "in", label: "What God Did IN Me", hint: "Spiritual growth, overcoming fear, courage, obedience, character, wisdom and understanding.", categories: ["Spiritual Growth", "Overcoming Fear", "Obedience", "God’s Character", "First-Time Experience", "Personal Milestone"] },
  { id: "through", label: "What God Did THROUGH Me", hint: "Prophetic ministry, intercession, teaching, worship, creativity, ministry and completed Kingdom assignments.", categories: ["Ministry Milestone", "Prophetic Fulfillment", "Creativity", "Completed Assignment"] },
];
/** Collections its categories point to (shown as suggestions; the person chooses). */
export const suggestedCollections = (e: Pick<MemorialEntry, "categories" | "prophetic">): CollectionId[] =>
  COLLECTIONS.filter((c) => c.categories.some((x) => e.categories.includes(x)) || (c.id === "through" && !!e.prophetic)).map((c) => c.id);

// ---------- Page design: template, variation, editorial elements, overrides (refinement §2–4) ----------
export type FrameStyle = "style" | "thin" | "none" | "polaroid" | "mat" | "double";
/** One element of the page moved, resized, hidden or brought forward (inches; the words themselves never change). */
export type ElementOverride = { id: string; dx?: number; dy?: number; dw?: number; dh?: number; hidden?: boolean; z?: number };
/** Something added to the page: a text box or a decoration (position in inches from the page's top-left). */
export type PageElement = {
  id: string;
  kind: "text" | "quote" | "sprig" | "tape" | "rule" | "box" | "corner";
  x: number; y: number; w: number; h: number;
  text?: string;
  /** Text boxes: the type it uses. */
  font?: "body" | "heading" | "script" | "caption";
  sizePt?: number;
  align?: "left" | "center" | "right";
  color?: "text" | "primary" | "accent" | "mutedText";
  z?: number;
};
export type EntryDesign = {
  /** The layout variation (styles.ts LAYOUT_VARIANTS); absent = the layout's first. */
  variant?: string;
  /** This page in another style than its book's (separate page designs in one book). */
  style?: DesignStyleId;
  dropCap?: boolean;
  /** A short line from the story set large (never new words: chosen by the person). */
  pullQuote?: string;
  /** A scripture set apart on the page (reference + its words, as approved). */
  callout?: { ref: string; text: string };
  /** A large milestone: a year, a date, an amount ("$2,400 provided"). */
  milestone?: string;
  /** A highlighted statement: an annual declaration, a provision statement, a celebration line. */
  statement?: string;
  frame?: FrameStyle;
  tape?: boolean;
  botanical?: boolean;
  texture?: boolean;
  handwrittenCaptions?: boolean;
  /** Continuation pages: a running head (default), two columns, or quiet (an ornament only). */
  continuation?: "running" | "columns" | "quiet";
  overrides?: ElementOverride[];
  elements?: PageElement[];
};

// ---------- Prophetic Milestones (refinement §9) ----------
export type PropheticKind = "confirmed" | "spoke-through" | "showed-before" | "understanding" | "taught-voice" | "used-me" | "prepared-me" | "capacity";
export const PROPHETIC_KINDS: { id: PropheticKind; label: string }[] = [
  { id: "confirmed", label: "He Confirmed His Word" }, { id: "spoke-through", label: "He Spoke Through Me" },
  { id: "showed-before", label: "He Showed Me Beforehand" }, { id: "understanding", label: "He Gave Me Understanding" },
  { id: "taught-voice", label: "He Taught Me His Voice" }, { id: "used-me", label: "He Used Me" },
  { id: "prepared-me", label: "He Prepared Me" }, { id: "capacity", label: "He Increased My Capacity" },
];
/** Fulfillment as I understand it — never decided by the studio. */
export type FulfillmentStatus = "pending" | "partial" | "possible" | "confirmed";
export const FULFILLMENT: { id: FulfillmentStatus; label: string; hint: string }[] = [
  { id: "pending", label: "Pending", hint: "Not yet seen." },
  { id: "partial", label: "Partially fulfilled", hint: "Some of it has happened." },
  { id: "possible", label: "Possibly fulfilled", hint: "It may have happened; I am still weighing it." },
  { id: "confirmed", label: "Confirmed by me", hint: "I believe it has come to pass." },
];
/** The optional prophetic fields, grouped so the original word, my interpretation, the report and my reflection stay apart. */
export const PROPHETIC_FIELDS: { id: string; label: string; part: "word" | "interpretation" | "report" | "reflection" }[] = [
  { id: "dateReceived", label: "Date received", part: "word" },
  { id: "dateSpoken", label: "Date spoken", part: "word" },
  { id: "originalWord", label: "Original prophetic word (exactly as given)", part: "word" },
  { id: "circumstances", label: "Circumstances surrounding the revelation", part: "word" },
  { id: "sensedBefore", label: "What I sensed before speaking", part: "word" },
  { id: "experiencedWhile", label: "What I experienced while speaking", part: "word" },
  { id: "howItCame", label: "How the revelation came", part: "word" },
  { id: "interpretation", label: "My interpretation at the time", part: "interpretation" },
  { id: "respondedAfter", label: "How I responded afterward", part: "interpretation" },
  { id: "dateFulfilled", label: "Date of reported fulfillment", part: "report" },
  { id: "whatOccurred", label: "What actually occurred (as reported)", part: "report" },
  { id: "supporting", label: "Supporting messages or screenshots (describe; add the pictures in step 5)", part: "report" },
  { id: "ministryEffect", label: "How the ministry affected others, if known", part: "report" },
  { id: "feltLearning", label: "How I felt when I learned what happened", part: "reflection" },
  { id: "learnedGod", label: "What I learned about God", part: "reflection" },
  { id: "learnedSpirit", label: "What I learned about how the Holy Spirit works through me", part: "reflection" },
  { id: "faithEffect", label: "How it influenced my faith and confidence", part: "reflection" },
];
export type PropheticRecord = {
  kind: PropheticKind;
  fields: Record<string, string>;
  fulfillment: FulfillmentStatus;
  /** Who it was for, as I want it to print. */
  recipient?: string;
  /** Print "a sister in Christ" (or my own wording) instead of the recipient's name. */
  anonymize?: boolean;
  anonymousAs?: string;
  /** Keep this record out of every printed book and export (still saved privately). */
  privateOnly?: boolean;
};
export const recipientShown = (p: PropheticRecord) => (p.anonymize ? (p.anonymousAs?.trim() || "someone God placed in my path") : (p.recipient ?? "").trim());

// ---------- Dated updates (refinement §12.8) ----------
export type DatedUpdate = { id: string; date: string; text: string; addedAt: string };

export type DesignStyleId = "luxury-editorial" | "classic-memorial" | "modern-scrapbook" | "vintage-keepsake" | "feminine-botanical" | "minimalist-photo" | "burgundy-gold" | "annual-yearbook" | "clean-print" | "custom";
export const DESIGN_STYLE_IDS: DesignStyleId[] = ["luxury-editorial", "classic-memorial", "modern-scrapbook", "vintage-keepsake", "feminine-botanical", "minimalist-photo", "burgundy-gold", "annual-yearbook", "clean-print", "custom"];

export type BookPresetId = "burgundy-gold" | "cream-editorial" | "black-gold" | "navy-bronze" | "soft-neutral";
/** Design presets (spec §16): a palette and fonts. Colors are by role, so a whole book recolors at once. */
export const BOOK_PRESETS: { id: BookPresetId; label: string; paletteId: string; heading: string; body: string }[] = [
  { id: "burgundy-gold", label: "Elegant Burgundy and Gold", paletteId: "dove-signature", heading: "Playfair Display", body: "Lora" },
  { id: "cream-editorial", label: "Cream Editorial", paletteId: "dove-signature", heading: "Cinzel", body: "Lora" },
  { id: "black-gold", label: "Black and Gold", paletteId: "dove-charcoal", heading: "Cinzel", body: "Lora" },
  { id: "navy-bronze", label: "Navy and Bronze", paletteId: "variant-blue", heading: "Playfair Display", body: "Lora" },
  { id: "soft-neutral", label: "Soft Neutral", paletteId: "dove-blush", heading: "Playfair Display", body: "Lato" },
];

export type MemorialBook = {
  id: string;
  title: string;
  subtitle: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
  /** Entry ids in page order (the same entry may be in other books too). */
  entries: string[];
  sizeId: string;
  /** How it will be bound (spec §17). Digital / print at home has no page minimum, so one memorial can be exported. */
  binding: BookBinding;
  preset: BookPresetId;
  titlePage: boolean;
  /** The Product Studio project last made from this book (rebuilt keeping every editor customization: rebuild.ts). */
  projectId?: string;
  /** The book's design style (styles.ts): fonts, colors and page treatments. Absent = from `preset` (older books). */
  style?: DesignStyleId;
  /** Book typography controls (refinement §5). Absent fields follow the style. */
  type?: BookTypography;
  /** Custom Design (style "custom"): the person's own fonts and palette. */
  custom?: { heading?: string; body?: string; script?: string; paletteId?: string };
  /** Book-level pages around the memorials, in order with them (refinement §11). Absent = title page + entries. */
  items?: BookItem[];
  /** What REMEMBER last generated into the project, so a rebuild keeps editor changes (rebuild.ts). */
  generated?: GeneratedState;
};

export type BookTypography = {
  titlePt?: number; subtitlePt?: number; datePt?: number; bodyPt?: number;
  /** Line spacing (× the size). */
  lineSpacing?: number;
  /** Space between paragraphs (in lines). */
  paragraphSpacing?: number;
  /** Letter spacing of titles (em). */
  titleTracking?: number;
  align?: "left" | "center";
  heading?: "style" | "caps" | "italic" | "script";
  captions?: "style" | "print" | "handwritten" | "serif-italic";
  scripture?: "style" | "italic-serif" | "script" | "caps";
};

/** A page or a memorial in the book, in order. Memorials point at entries; other pages carry their own words. */
export type BookItemKind = "entry" | "cover" | "back-cover" | "title" | "dedication" | "contents" | "divider" | "chapter" | "blank" | "scrapbook";
export type BookItem = {
  id: string;
  kind: BookItemKind;
  /** kind "entry": the entry id. */
  entryId?: string;
  title?: string;
  subtitle?: string;
  text?: string;
  /** Pictures on covers, dividers, chapter openings and scrapbook pages (artwork store ids). */
  media?: MemorialMedia[];
  /** This page in another style than the book's. */
  style?: DesignStyleId;
};
export const BOOK_ITEM_KINDS: { id: Exclude<BookItemKind, "entry">; label: string; hint: string }[] = [
  { id: "cover", label: "Front cover", hint: "Title, subtitle and a cover picture." },
  { id: "title", label: "Title page", hint: "The book's title and subtitle." },
  { id: "dedication", label: "Dedication", hint: "A short dedication." },
  { id: "contents", label: "Table of contents", hint: "Every memorial and section with its page number." },
  { id: "divider", label: "Section divider", hint: "Opens a section (What God Did FOR Me, 2026, …)." },
  { id: "chapter", label: "Chapter opening", hint: "A chapter title with an opening picture or scripture." },
  { id: "scrapbook", label: "Freeform scrapbook page", hint: "Pictures and notes arranged freely." },
  { id: "blank", label: "Blank page", hint: "An empty page (or a page for writing by hand)." },
  { id: "back-cover", label: "Back cover", hint: "A closing word on the back." },
];

/** What a rebuild last wrote: the project's design settings as generated, and a fingerprint of each generated part. */
export type GeneratedState = {
  design: Record<string, unknown>;
  parts: Record<string, string>;
  order: string[];
};

export type BookBinding = "digital" | "coil" | "discbound" | "ring-7" | "perfect-bound" | "case-bound";
export const BOOK_BINDINGS: { id: BookBinding; label: string }[] = [
  { id: "digital", label: "Digital / print at home" }, { id: "coil", label: "Spiral binding" }, { id: "discbound", label: "Disc binding" },
  { id: "ring-7", label: "Ring binding" }, { id: "perfect-bound", label: "Perfect binding (paperback, 24+ pages)" }, { id: "case-bound", label: "Hardcover (24+ pages)" },
];

export const BOOK_SIZES: { id: string; label: string }[] = [
  { id: "8.5x11", label: "US Letter 8.5 × 11 in" }, { id: "7x10", label: "7 × 10 in" }, { id: "7x9", label: "7 × 9 in" },
  { id: "6x9", label: "6 × 9 in" }, { id: "5.5x8.5", label: "Half Letter 5.5 × 8.5 in" }, { id: "8.5x8.5", label: "Square 8.5 × 8.5 in" },
];

const rid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const newId = rid;

export function newEntry(over: Partial<MemorialEntry> = {}): MemorialEntry {
  const now = new Date().toISOString();
  return {
    id: rid("mem"), title: "", status: "captured", createdAt: now, updatedAt: now, step: 0, sources: [], fields: {}, style: "original", versions: {},
    categories: [], scriptures: [], media: [], layout: "full-testimony", showDate: true, showCategories: false, ...over,
  };
}

export function newBook(over: Partial<MemorialBook> = {}): MemorialBook {
  const now = new Date().toISOString();
  return { id: rid("book"), title: "Book of Remembrance", subtitle: "", createdAt: now, updatedAt: now, entries: [], sizeId: "8.5x11", binding: "digital", preset: "burgundy-gold", titlePage: true, ...over };
}

/** The book in order: its own items, or (older books) the title page then its entries. Entries added since join at the end. */
export function bookItems(b: MemorialBook): BookItem[] {
  const base: BookItem[] = b.items ?? [...(b.titlePage ? [{ id: "title", kind: "title" as const }] : []), ...b.entries.map((id) => ({ id: `entry-${id}`, kind: "entry" as const, entryId: id }))];
  const listed = new Set(base.filter((i) => i.kind === "entry").map((i) => i.entryId));
  const kept = base.filter((i) => i.kind !== "entry" || b.entries.includes(i.entryId!));
  return [...kept, ...b.entries.filter((id) => !listed.has(id)).map((id) => ({ id: `entry-${id}`, kind: "entry" as const, entryId: id }))];
}
/** Set the book's order (keeps `entries` in step with it, so older code and every book view agree). */
export function withItems(b: MemorialBook, items: BookItem[]): MemorialBook {
  return { ...b, items, entries: items.filter((i) => i.kind === "entry" && i.entryId).map((i) => i.entryId!), titlePage: items.some((i) => i.kind === "title") };
}

/** Everything I captured, in order, exactly as received. */
/**
 * Everything captured, in order. A recording that has a machine transcript is read through that transcript
 * (the words the browser caught while recording stay on the recording, but are not counted twice).
 */
export const originalText = (e: MemorialEntry) => {
  const transcribed = new Set(e.sources.filter((s) => s.machine && s.fromSourceId && s.text.trim()).map((s) => s.fromSourceId));
  const latest = new Map<string, string>();
  for (const s of e.sources) if (s.machine && s.fromSourceId) latest.set(s.fromSourceId, s.id);
  return e.sources
    .filter((s) => !s.answerFor && !transcribed.has(s.id) && !(s.machine && s.fromSourceId && latest.get(s.fromSourceId) !== s.id))
    .map((s) => s.text.trim()).filter(Boolean).join("\n\n");
};

/** The story that prints, in the chosen style. A style with no version yet prints the original words (never blank, never invented). */
export function storyText(e: MemorialEntry): string {
  if (e.style === "structured" && e.structured?.some((x) => x.text.trim())) return e.structured.filter((x) => x.text.trim()).map((x) => `${x.heading.toUpperCase()}\n${x.text.trim()}`).join("\n\n");
  if (e.style !== "original" && e.style !== "structured" && e.versions[e.style]?.trim()) return e.versions[e.style]!.trim();
  return originalText(e);
}

/** Dated additions as they print after the story (the original story is never changed). */
export const updatesText = (e: MemorialEntry) => (e.updates ?? []).filter((u) => u.text.trim()).map((u) => `UPDATE${u.date.trim() ? ` — ${u.date.trim()}` : ""}\n${u.text.trim()}`).join("\n\n");

export const entryTitle = (e: MemorialEntry) => e.title.trim() || e.fields.title?.value.trim() || e.fields.memorialName?.value.trim() || "Untitled memorial";
export const eventDate = (e: MemorialEntry) => e.fields.eventDate?.value.trim() || "";
/** Scriptures that print: approved ones only. */
export const approvedScriptures = (e: MemorialEntry) => e.scriptures.filter((s) => s.approved && s.ref.trim());

export function normalizeEntry(raw: Partial<MemorialEntry> & { id: string }): MemorialEntry {
  const base = newEntry({ id: raw.id });
  const e = { ...base, ...raw } as MemorialEntry;
  return {
    ...e, sources: Array.isArray(e.sources) ? e.sources : [], fields: e.fields && typeof e.fields === "object" ? e.fields : {}, versions: e.versions ?? {},
    categories: Array.isArray(e.categories) ? e.categories : [], scriptures: Array.isArray(e.scriptures) ? e.scriptures : [], media: Array.isArray(e.media) ? e.media : [],
    layout: MEMORIAL_LAYOUTS.some((l) => l.id === e.layout) ? e.layout : "full-testimony",
    collections: Array.isArray(e.collections) ? e.collections.filter((c) => c === "for" || c === "in" || c === "through") : [],
    updates: Array.isArray(e.updates) ? e.updates : [],
    related: Array.isArray(e.related) ? e.related : [],
    design: e.design && typeof e.design === "object" ? e.design : {},
  };
}
export function normalizeBook(raw: Partial<MemorialBook> & { id: string }): MemorialBook {
  const b = { ...newBook({ id: raw.id }), ...raw } as MemorialBook;
  return { ...b, items: Array.isArray(b.items) ? b.items : undefined, style: DESIGN_STYLE_IDS.includes(b.style as DesignStyleId) ? b.style : undefined, entries: Array.isArray(b.entries) ? b.entries : [], binding: BOOK_BINDINGS.some((x) => x.id === b.binding) ? b.binding : "digital", preset: BOOK_PRESETS.some((p) => p.id === b.preset) ? b.preset : "burgundy-gold" };
}
