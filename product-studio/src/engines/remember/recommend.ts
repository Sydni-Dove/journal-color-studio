/**
 * Layout recommendations (step 6): from the number of pictures, their orientation, the story's length, the entry's
 * categories and the page. The person can always choose any layout.
 */
import { layoutInfo, MEMORIAL_LAYOUTS, storyText, type MemorialEntry, type MemorialLayoutId } from "./model";

export function recommendLayouts(e: MemorialEntry): MemorialLayoutId[] {
  const n = e.media.length;
  const words = storyText(e).split(/\s+/).filter(Boolean).length;
  const portrait = e.media.filter((m) => m.h > m.w * 1.15).length;
  const has = (c: string) => e.categories.includes(c);
  const docs = e.media.filter((m) => ["certificate", "receipt", "screenshot", "document"].includes(m.kind)).length;
  const score = (id: MemorialLayoutId): number => {
    const l = layoutInfo(id);
    let s = 0;
    if (n >= l.photos[0] && n <= l.photos[1]) s += 4;
    else s -= Math.min(4, Math.abs(n < l.photos[0] ? l.photos[0] - n : n - l.photos[1]));
    if (l.story === "long" && words > 250) s += 3;
    if (l.story === "short" && words <= 80) s += 3;
    if (l.story === "short" && words > 250) s -= 3;
    // Evidence (a certificate, receipt, screenshot) is what a Provision Record is for.
    if (id === "provision-record") s += (docs ? 4 : 0) + (has("Provision") || has("Business") || has("Financial Breakthrough") ? 3 : 0);
    if (id === "it-is-finished" && (has("Completed Assignment") || e.media.some((m) => m.kind === "book-cover"))) s += 3;
    if (id === "god-spoke-it" && (has("Prophetic Fulfillment") || has("Ministry Milestone") || (e.reflection ?? "").trim())) s += 3;
    if (id === "year-of-done" && n >= 4) s += 2;
    if (id === "photo-celebration" && portrait >= 1 && n <= 2 && words <= 80 && !docs) s += 2;
    return s;
  };
  return MEMORIAL_LAYOUTS.map((l) => l.id).sort((a, b) => score(b) - score(a));
}
