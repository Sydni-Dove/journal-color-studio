/**
 * REMEMBER online saving (refinement brief §1): memorial entries and books join the studio's one shared sync
 * (persistence/itemsSync.ts) as kinds remember-entry / remember-book. Against a fake online store with the real
 * table's compare-and-swap rules: entries, books, pictures, documents and the original audio go up; a second device
 * receives them and can edit them; edits on both devices keep both (nothing lost); an entry open in the wizard is
 * never replaced underneath; deletions travel. Fictional content only.
 * (Owner-only access was tested against the live database with two accounts; see HANDOFF.md.)
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const files = new Map<string, Blob>();
vi.mock("../src/engines/artwork/store", () => ({
  getArtworkFile: async (id: string) => files.get(id) ?? null,
  putArtworkFile: async (id: string, b: Blob) => (files.set(id, b), true),
}));

import { artworkIds, syncItems, type Item, type ItemsBackend } from "../src/persistence/itemsSync";
import { holdItem } from "../src/persistence/itemBases";
import { localRememberStore } from "../src/persistence/rememberStore";
import { newBook, newEntry } from "../src/engines/remember/model";

const PHOTO = "c".repeat(64), AUDIO = "d".repeat(64), ROT = "e".repeat(64);
const devices: Map<string, string>[] = [new Map(), new Map()];
const use = (n: 0 | 1) => {
  const m = devices[n];
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; },
  });
};
const deviceFiles: Map<string, Blob>[] = [new Map(), new Map()];
const useFiles = (n: 0 | 1) => { files.clear(); for (const [k, v] of deviceFiles[n]) files.set(k, v); };
const keepFiles = (n: 0 | 1) => { deviceFiles[n] = new Map(files); };

beforeEach(() => {
  devices[0].clear(); devices[1].clear(); deviceFiles[0].clear(); deviceFiles[1].clear(); files.clear();
  vi.stubGlobal("window", { dispatchEvent: () => true });
  use(0);
});

function fakeOnline() {
  const rows = new Map<string, Item>();
  const pics = new Map<string, Blob>();
  const backend: ItemsBackend = {
    async list() { return [...rows.values()].map((r) => ({ ...structuredClone(r), data: undefined })); },
    async get(kind, id) { return structuredClone(rows.get(`${kind}:${id}`) ?? null); },
    async putIf(item, expected) {
      const cur = rows.get(`${item.kind}:${item.id}`);
      if (expected === null ? cur : !cur || cur.updatedAt !== expected || cur.deletedAt) return false;
      rows.set(`${item.kind}:${item.id}`, structuredClone({ ...item, deletedAt: null }));
      return true;
    },
    async removeIf(kind, id, upTo) {
      const cur = rows.get(`${kind}:${id}`);
      if (!cur || cur.deletedAt) return true;
      if (cur.updatedAt > upTo) return false;
      cur.deletedAt = new Date().toISOString();
      return true;
    },
    async hasArtwork(ids) { return new Set(ids.filter((i) => pics.has(i))); },
    async putArtwork(id, b) { pics.set(id, b); },
    async getArtwork(id) { return pics.get(id) ?? null; },
  };
  return { backend, rows, pics };
}

const sample = () => newEntry({
  id: "mem-1", title: "The Bakery Opened", updatedAt: "2026-12-01T10:00:00.000Z",
  sources: [{ id: "s1", kind: "recording", text: "Fictional sample words.", audioId: AUDIO, audioMime: "audio/webm", addedAt: "2026-12-01T10:00:00.000Z" }],
  media: [{ id: "m1", assetId: PHOTO, rotatedAssetId: ROT, rotation: 90, name: "storefront.jpg", mime: "image/jpeg", w: 800, h: 600, caption: "Opening day", kind: "photo", fit: "fill", crop: { x: 0.5, y: 0.5, zoom: 1 } }],
});

describe("REMEMBER entries and books save privately online", () => {
  it("finds every file an entry keeps: pictures, rotated copies and the original audio", () => {
    expect(artworkIds({ kind: "remember-entry", id: "mem-1", name: "", updatedAt: "", data: sample() }).sort()).toEqual([AUDIO, PHOTO, ROT].sort());
  });

  it("device A's entry, book, pictures and recording go up; device B receives them, edits, and A gets the edit", async () => {
    const online = fakeOnline();
    localRememberStore.saveEntry(sample());
    localRememberStore.saveBook(newBook({ id: "book-1", title: "Year of Provision", entries: ["mem-1"], updatedAt: "2026-12-01T10:00:00.000Z" }));
    files.set(PHOTO, new Blob(["p"])); files.set(ROT, new Blob(["r"])); files.set(AUDIO, new Blob(["a"], { type: "audio/webm" }));
    const up = await syncItems(online.backend);
    expect(up.uploaded).toBe(2);
    expect([...online.rows.keys()].sort()).toEqual(["remember-book:book-1", "remember-entry:mem-1"]);
    expect([...online.pics.keys()].sort()).toEqual([AUDIO, PHOTO, ROT].sort());
    keepFiles(0);

    // Device B: a new device, signed in to the same account.
    use(1); useFiles(1);
    const down = await syncItems(online.backend);
    expect(down.downloaded).toBe(2);
    expect(localRememberStore.entry("mem-1")?.title).toBe("The Bakery Opened");
    expect(localRememberStore.book("book-1")?.entries).toEqual(["mem-1"]);
    expect(files.has(AUDIO) && files.has(PHOTO)).toBe(true);
    localRememberStore.saveEntry({ ...localRememberStore.entry("mem-1")!, title: "The Bakery Opened Its Doors", updatedAt: "2026-12-02T09:00:00.000Z" });
    await syncItems(online.backend);
    keepFiles(1);

    // Back on A: the edit arrives.
    use(0); useFiles(0);
    await syncItems(online.backend);
    expect(localRememberStore.entry("mem-1")?.title).toBe("The Bakery Opened Its Doors");
  });

  it("edited on both devices: the newer stays and the older is kept as a copy (nothing lost)", async () => {
    const online = fakeOnline();
    localRememberStore.saveEntry(sample());
    await syncItems(online.backend);
    use(1);
    await syncItems(online.backend);
    localRememberStore.saveEntry({ ...localRememberStore.entry("mem-1")!, reflection: "B's words", updatedAt: "2026-12-03T00:00:00.000Z" });
    use(0);
    localRememberStore.saveEntry({ ...localRememberStore.entry("mem-1")!, reflection: "A's words", updatedAt: "2026-12-02T00:00:00.000Z" });
    await syncItems(online.backend);
    use(1);
    await syncItems(online.backend);
    expect(localRememberStore.entries().map((e) => e.reflection).sort()).toEqual(["A's words", "B's words"]);
    await syncItems(online.backend); // B's next sync sends the kept copy up too
    use(0);
    await syncItems(online.backend);
    const all = localRememberStore.entries();
    expect(all.map((e) => e.reflection).sort()).toEqual(["A's words", "B's words"]);
  });

  it("an entry open in the wizard is not replaced underneath; deletions travel", async () => {
    const online = fakeOnline();
    localRememberStore.saveEntry(sample());
    await syncItems(online.backend);
    use(1);
    await syncItems(online.backend);
    localRememberStore.saveEntry({ ...localRememberStore.entry("mem-1")!, title: "From B", updatedAt: "2026-12-05T00:00:00.000Z" });
    await syncItems(online.backend);
    use(0);
    const release = holdItem("remember-entry", "mem-1");
    const r = await syncItems(online.backend);
    expect(r.deferred).toBe(1);
    expect(localRememberStore.entry("mem-1")?.title).toBe("The Bakery Opened");
    release();
    await syncItems(online.backend);
    expect(localRememberStore.entry("mem-1")?.title).toBe("From B");
    localRememberStore.removeEntry("mem-1");
    await syncItems(online.backend);
    expect(online.rows.get("remember-entry:mem-1")?.deletedAt).toBeTruthy();
    use(1);
    await syncItems(online.backend);
    expect(localRememberStore.entry("mem-1")).toBeNull();
  });
});
