/**
 * BSB (Berean Standard Bible) as the modern translation, from Dec 11, 2026: HarperCollins refused NIV permission, so
 * NIV wording can't be exported; the BSB (public domain since April 30, 2023) replaces it. Every word comes from the
 * official file (bereanbible.com/bsb.txt), kept unchanged in public/bible/bsb.txt.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import PSALM_TITLES from "../src/engines/coloringBook/bsbPsalmTitles.json";
import { isExactBsb, loadBsb, lookupBsb, parseBsb, resetBsbCache, withoutPsalmTitle } from "../src/engines/coloringBook/bsb";
import { fetchPublicDomain, MODERN_TRANSLATION, TRANSLATIONS, translationOf } from "../src/engines/coloringBook/scripture";
import { switchTranslation } from "../src/engines/coloringBook/spreadImport";
import { quotesWording, whatsMissing } from "../src/engines/coloringBook/missing";
import { briefFor } from "../src/engines/coloringBook/assembleBook";
import { spreadArtPrompt } from "../src/engines/coloringBook/spread";
import { scenePrompt } from "../src/engines/cover/coloring";
import { newBrief } from "../src/engines/cover/brief";
import type { Scene } from "../src/engines/cover/brief";
import { mommyAndMe, PSALM_139_14, SPREAD_1, SPREAD_2 } from "./fixtures/mommyAndMe";

const FILE = resolve(__dirname, "../public/bible/bsb.txt");
const RAW = readFileSync(FILE);
const BSB = parseBsb(RAW.toString("utf8"));
/** Serves the app's copy of the file, as the browser would. */
const fileFetch = (async (url: string) => {
  expect(String(url)).toMatch(/bible\/bsb\.txt$/);
  return new Response(RAW);
}) as unknown as typeof fetch;
const fetchBsb = (ref: string, t: string) => fetchPublicDomain(ref, t, fileFetch);

beforeEach(() => resetBsbCache());

describe("the official BSB text", () => {
  it("is the unchanged official file: 31,102 verses", () => {
    expect(createHash("sha256").update(RAW).digest("hex")).toBe("2ac3af1de52d4e68261cba91d85c320b7eadc6560e830d99e591767b8ff5ca96");
    expect(BSB.size).toBe(31102);
    expect(BSB.get("Genesis 1:1")).toBe("In the beginning God created the heavens and the earth.");
    expect(BSB.get("Revelation 22:21")).toBe("The grace of the Lord Jesus be with all the saints. Amen.");
  });

  it("reads verses word for word, letter for letter", () => {
    const get = (ref: string) => { const r = lookupBsb(BSB, ref); return r.ok ? r.text : r.reason; };
    expect(get("John 3:16")).toBe("For God so loved the world that He gave His one and only Son, that everyone who believes in Him shall not perish but have eternal life.");
    expect(get("Proverbs 31:26")).toBe("She opens her mouth with wisdom, and faithful instruction is on her tongue.");
    expect(get("Philippians 4:13")).toBe("I can do all things through Christ who gives me strength.");
    expect(get("1 John 4:19")).toBe("We love because He first loved us.");
    // Ranges and lists join the verses with one space; Product Studio's book names map to the file's.
    expect(get("Psalms 23:1-3")).toBe("The LORD is my shepherd; I shall not want. He makes me lie down in green pastures; He leads me beside quiet waters. He restores my soul; He guides me in the paths of righteousness for the sake of His name.");
    expect(get("Psalm 23:1, 3")).toBe("The LORD is my shepherd; I shall not want. He restores my soul; He guides me in the paths of righteousness for the sake of His name.");
    expect(get("Song of Songs 2:4")).toBe("He has brought me to the house of wine, and his banner over me is love.");
  });

  it("never returns part of a passage: a missing verse fails the whole reference", () => {
    expect(lookupBsb(BSB, "Psalm 23:6-7").ok).toBe(false);
    expect(lookupBsb(BSB, "Psalm 151:1").ok).toBe(false);
    expect(lookupBsb(BSB, "not a reference").ok).toBe(false);
  });

  it("psalm titles: left out of verse 1 as in printed BSB Bibles, each one exactly as the file has it", () => {
    const titles = PSALM_TITLES as Record<string, string>;
    expect(Object.keys(titles)).toHaveLength(116);
    for (const [n, title] of Object.entries(titles)) {
      const v1 = BSB.get(`Psalm ${n}:1`)!;
      expect(v1.startsWith(`${title} `)).toBe(true);
      expect(`${title} ${withoutPsalmTitle(+n, v1)}`).toBe(v1);
    }
    const kept = lookupBsb(BSB, "Psalm 23:1", { psalmTitle: true });
    expect(kept.ok && kept.text).toBe("A Psalm of David. The LORD is my shepherd; I shall not want.");
    // Psalm 1 has no title: verse 1 is untouched.
    expect(withoutPsalmTitle(1, BSB.get("Psalm 1:1")!)).toBe(BSB.get("Psalm 1:1"));
  });

  it("is fetched from the app's own copy (no outside service), loaded once", async () => {
    let calls = 0;
    const counting = (async (u: string) => { calls++; return fileFetch(u); }) as unknown as typeof fetch;
    const a = await fetchPublicDomain("Proverbs 31:26", "BSB", counting);
    const b = await fetchPublicDomain("prov 16:24".replace("prov", "Proverbs"), "bsb", counting);
    expect(a).toEqual({ ok: true, reference: "Proverbs 31:26", text: "She opens her mouth with wisdom, and faithful instruction is on her tongue." });
    expect(b.ok && b.text).toBe("Pleasant words are a honeycomb, sweet to the soul and healing to the bones.");
    expect(calls).toBe(1);
    resetBsbCache();
    const offline = await fetchPublicDomain("John 3:16", "BSB", (async () => { throw new Error("offline"); }) as unknown as typeof fetch);
    expect(offline.ok).toBe(false);
  });
});

describe("translations", () => {
  it("BSB is offered alongside KJV and WEB, public domain; NIV is marked denied", () => {
    const ids = TRANSLATIONS.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(["BSB", "KJV", "WEB"]));
    expect(ids.indexOf("BSB")).toBeLessThan(ids.indexOf("KJV"));
    expect(translationOf("BSB").publicDomain).toBe(true);
    expect(translationOf("NIV").denied).toMatch(/HarperCollins denied permission .* Dec 11, 2026/);
    expect(MODERN_TRANSLATION).toBe("BSB");
  });
  it("new books start in the BSB", () => {
    expect(newBrief().translation).toBe("BSB");
  });
  it("a BSB book needs no permission and gets the public-domain line, not a publisher notice", () => {
    const book = mommyAndMe({ brief: { ...mommyAndMe().brief, translation: "BSB" } });
    expect(whatsMissing(book).some((i) => i.id === "license")).toBe(false);
  });
});

describe("NIV books: blocked, then switched to the BSB", () => {
  const nivBook = () => mommyAndMe({ brief: { ...mommyAndMe().brief, translation: "NIV" } });

  it("any NIV wording blocks export, and the permission tick doesn't unlock it", () => {
    expect(quotesWording(nivBook())).toBe(true);
    for (const b of [nivBook(), { ...nivBook(), scripturePermission: true }]) {
      const lic = whatsMissing(b).find((i) => i.id === "license");
      expect(lic?.severity).toBe("blocking");
      expect(lic?.detail).toMatch(/Switch this book to BSB/);
    }
    // References only (no wording printed): nothing to block.
    const refsOnly = { ...nivBook(), content: { ...nivBook().content, scripture: "reference" as const } };
    const plain = refsOnly.brief.scenes.map((s) => ({ ...s, mommy: s.mommy && { ...s.mommy, readWord: [] } }));
    expect(quotesWording({ ...refsOnly, brief: { ...refsOnly.brief, scenes: plain } })).toBe(false);
  });

  it("switching refills every verse and exact quote from the BSB, clears every approval, keeps paraphrases", async () => {
    const { scenes, report } = await switchTranslation(nivBook().brief.scenes, "BSB", fetchBsb);
    const [a, b] = scenes;
    expect(a.verseText).toBe(BSB.get("Psalm 139:14"));
    expect(a.verseText).not.toBe(PSALM_139_14);
    expect(b.verseText).toBe("We love because He first loved us.");
    expect(scenes.every((s) => s.verseApproved === undefined)).toBe(true);
    expect(a.mommy!.readWord[0]).toEqual({ ...SPREAD_1.mommy!.readWord[0], text: BSB.get("Psalm 139:14") });
    expect(a.mommy!.readWord[1].text).toBe(BSB.get("Genesis 1:27"));
    expect(a.mommy!.readWord[2]).toEqual(SPREAD_1.mommy!.readWord[2]); // paraphrase: not Scripture wording
    expect(b.mommy!.readWord.map((l) => l.text)).toEqual([BSB.get("1 John 4:19"), BSB.get("1 Corinthians 13:4")]);
    expect(report.cleared).toEqual([]);
    // Pictures are never touched.
    expect(scenes.map((s) => [s.illustrationId, s.mommy?.illustrationId])).toEqual([SPREAD_1, SPREAD_2].map((s) => [s.illustrationId, s.mommy?.illustrationId]));
  });

  it("wording that can't be refilled is removed, never left in the NIV", async () => {
    const bad: Scene = { ...SPREAD_2, id: "bad", scriptureRef: "Psalm 151:1", verseText: "old NIV wording", verseApproved: "x", mommy: { ...SPREAD_2.mommy!, readWord: [{ text: "old NIV quote", ref: "Psalm 151:2", kind: "exact" }] } };
    const noRef: Scene = { id: "noref", title: "No reference", text: "", verseText: "pasted NIV wording", verseApproved: "x" };
    const { scenes, report } = await switchTranslation([bad, noRef], "BSB", fetchBsb);
    expect(scenes[0].verseText).toBeUndefined();
    expect(scenes[0].mommy!.readWord[0].text).toBe("");
    expect(scenes[1].verseText).toBeUndefined();
    expect(report.cleared).toEqual(["God Loved Us First: Psalm 151:1", "God Loved Us First: Psalm 151:2", "No reference: verse without a reference"]);
  });

  it("after switching, the book needs each verse proofread and approved before export", async () => {
    const book = nivBook();
    const { scenes } = await switchTranslation(book.brief.scenes, "BSB", fetchBsb);
    const switched = { ...book, brief: { ...book.brief, translation: "BSB", scenes } };
    const issues = whatsMissing(switched);
    expect(issues.some((i) => i.id === "license")).toBe(false);
    expect(issues.filter((i) => i.id.startsWith("verse-")).length).toBeGreaterThan(0);
  });
});

describe("letter-for-letter check against the official BSB", () => {
  const bsbBook = () => mommyAndMe({ brief: { ...mommyAndMe().brief, translation: "BSB" } });
  it("export waits until the BSB has loaded, then flags any wording that isn't the BSB's", async () => {
    expect(whatsMissing(bsbBook()).find((i) => i.id === "bsb-check")?.severity).toBe("blocking");
    await loadBsb(fileFetch);
    const issues = whatsMissing(bsbBook());
    expect(issues.some((i) => i.id === "bsb-check")).toBe(false);
    // The fixture's KJV wording, labelled BSB: every verse and quote is caught.
    expect(issues.filter((i) => i.id.startsWith("bsb-")).map((i) => i.id)).toEqual(["bsb-wonderful", "bsb-line-wonderful-0", "bsb-line-wonderful-1", "bsb-first", "bsb-line-first-0", "bsb-line-first-1"]);
  });
  it("refilled from the BSB: nothing to flag; one changed letter is caught", async () => {
    await loadBsb(fileFetch);
    const book = bsbBook();
    const { scenes } = await switchTranslation(book.brief.scenes, "BSB", fetchBsb);
    const ok = { ...book, brief: { ...book.brief, scenes } };
    expect(whatsMissing(ok).filter((i) => i.id.startsWith("bsb-"))).toEqual([]);
    const typo = scenes.map((s, i) => (i === 1 ? { ...s, verseText: s.verseText!.replace("loved us", "loves us") } : s));
    expect(whatsMissing({ ...book, brief: { ...book.brief, scenes: typo } }).map((i) => i.id)).toContain("bsb-first");
    expect(isExactBsb(BSB, "Psalm 23:1", "A Psalm of David. The LORD is my shepherd; I shall not want.")).toBe(true);
    expect(isExactBsb(BSB, "Psalm 23:1", "The LORD is my shepherd; I shall not want.")).toBe(true);
    expect(isExactBsb(BSB, "Psalm 23:1", "The Lord is my shepherd; I shall not want.")).toBe(false);
  });
});

describe("pictures stay clean: no Scripture in any Art Prompt", () => {
  it("Devotional Spread prompts carry no verse or quote wording", async () => {
    const book = mommyAndMe({ brief: { ...mommyAndMe().brief, translation: "BSB" } });
    const { scenes } = await switchTranslation(book.brief.scenes, "BSB", fetchBsb);
    const b = briefFor({ ...book, brief: { ...book.brief, scenes } });
    const words = scenes.flatMap((s) => [s.verseText ?? "", ...(s.mommy?.readWord.map((l) => l.text) ?? [])]).filter(Boolean);
    for (const s of b.scenes) for (const side of ["daughter", "mommy"] as const) {
      const p = spreadArtPrompt(book, b, s, side);
      for (const w of words) expect(p).not.toContain(w.slice(0, 30));
    }
  });
  it("coloring page prompts (Product Studio adds the verse) carry no verse wording", () => {
    const verse = BSB.get("Proverbs 31:26")!;
    const b = newBrief({ scenes: [{ id: "s", title: "Wisdom", text: "A girl reads to her little sister.", scriptureRef: "Proverbs 31:26", verseText: verse, verseApproved: "x" }] });
    expect(b.scriptureMode).toBe("page");
    expect(scenePrompt(b, b.scenes[0], 0)).not.toContain(verse.slice(0, 30));
  });
});
