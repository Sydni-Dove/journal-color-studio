/**
 * REMEMBER — memorial entries and books, saved on this device (localStorage, one key per entry / book plus an index,
 * under the studio's versioned prefix). Pictures and original audio recordings live in the device file store
 * (engines/artwork/store.ts, IndexedDB), by content id, byte for byte.
 *
 * Online saving: signed in, entries and books also save to the account (product_studio_items, kinds remember-entry and
 * remember-book, owner-only row level security), and their pictures, documents and original audio to the private
 * bucket — through the studio's one shared sync (persistence/itemsSync.ts). A save here announces itself; nothing here
 * polls anything. This device keeps its own copy, so work is never lost offline (local recovery).
 * Saves never delete an entry's sources: entries are only removed when the person deletes them.
 */
import { announceItemsChanged, markItemDeleted } from "./itemBases";
import { normalizeBook, normalizeEntry, type MemorialBook, type MemorialEntry } from "../engines/remember/model";

const PREFIX = "dove-product-studio:v1:remember";
const ENTRY_INDEX = `${PREFIX}:entry-index`;
const BOOK_INDEX = `${PREFIX}:book-index`;
const entryKey = (id: string) => `${PREFIX}:entry:${id}`;
const bookKey = (id: string) => `${PREFIX}:book:${id}`;

const readJson = (key: string): unknown => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const ids = (key: string): string[] => {
  const v = readJson(key);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
};

type Listener = () => void;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach((l) => l());

export interface RememberStore {
  entries(): MemorialEntry[];
  entry(id: string): MemorialEntry | null;
  /** Throws when the browser refuses the write (storage full), so the screen can say so. */
  saveEntry(e: MemorialEntry): void;
  removeEntry(id: string): void;
  books(): MemorialBook[];
  book(id: string): MemorialBook | null;
  saveBook(b: MemorialBook): void;
  removeBook(id: string): void;
  dropEntry(id: string): void;
  dropBook(id: string): void;
  subscribe(l: Listener): () => void;
}

export const localRememberStore: RememberStore = {
  entries() {
    return ids(ENTRY_INDEX).map((id) => this.entry(id)).filter((e): e is MemorialEntry => !!e).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  entry(id) {
    const raw = readJson(entryKey(id)) as (Partial<MemorialEntry> & { id: string }) | null;
    return raw && typeof raw.id === "string" ? normalizeEntry(raw) : null;
  },
  saveEntry(e) {
    localStorage.setItem(entryKey(e.id), JSON.stringify(e));
    const list = ids(ENTRY_INDEX);
    if (!list.includes(e.id)) localStorage.setItem(ENTRY_INDEX, JSON.stringify([...list, e.id]));
    announceItemsChanged();
    notify();
  },
  removeEntry(id) {
    try {
      const was = this.entry(id);
      if (was) markItemDeleted("remember-entry", id, was.updatedAt);
      localStorage.removeItem(entryKey(id));
      localStorage.setItem(ENTRY_INDEX, JSON.stringify(ids(ENTRY_INDEX).filter((x) => x !== id)));
      // Books keep their order; a deleted entry simply drops out of them.
      for (const b of this.books()) if (b.entries.includes(id)) this.saveBook({ ...b, entries: b.entries.filter((x) => x !== id) });
    } catch {
      /* storage blocked: nothing to remove */
    }
    notify();
  },
  books() {
    return ids(BOOK_INDEX).map((id) => this.book(id)).filter((b): b is MemorialBook => !!b).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  book(id) {
    const raw = readJson(bookKey(id)) as (Partial<MemorialBook> & { id: string }) | null;
    return raw && typeof raw.id === "string" ? normalizeBook(raw) : null;
  },
  saveBook(b) {
    localStorage.setItem(bookKey(b.id), JSON.stringify(b));
    const list = ids(BOOK_INDEX);
    if (!list.includes(b.id)) localStorage.setItem(BOOK_INDEX, JSON.stringify([...list, b.id]));
    announceItemsChanged();
    notify();
  },
  removeBook(id) {
    try {
      const was = this.book(id);
      if (was) markItemDeleted("remember-book", id, was.updatedAt);
      localStorage.removeItem(bookKey(id));
      localStorage.setItem(BOOK_INDEX, JSON.stringify(ids(BOOK_INDEX).filter((x) => x !== id)));
    } catch {
      /* storage blocked */
    }
    notify();
  },
  /** A removal that came from another device (not a deletion to send back online). */
  dropEntry(id: string) {
    try { localStorage.removeItem(entryKey(id)); localStorage.setItem(ENTRY_INDEX, JSON.stringify(ids(ENTRY_INDEX).filter((x) => x !== id))); } catch { /* blocked */ }
    notify();
  },
  dropBook(id: string) {
    try { localStorage.removeItem(bookKey(id)); localStorage.setItem(BOOK_INDEX, JSON.stringify(ids(BOOK_INDEX).filter((x) => x !== id))); } catch { /* blocked */ }
    notify();
  },
  subscribe(l) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
