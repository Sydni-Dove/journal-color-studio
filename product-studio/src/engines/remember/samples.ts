/**
 * Fictional sample memorials for template previews and tests (refinement §7, §13). Every name, event and word here is
 * made up; none of it is Sydni's. Pictures are generated scenes (components/remember/samplePhotos.ts), never real photos.
 */
import type { MemorialEntry, MemorialLayoutId, MemorialMedia } from "./model";
import { newEntry } from "./model";

export type SampleScene = "graduation" | "storefront" | "sunrise" | "stage" | "family" | "studio" | "letter" | "mountain" | "flowers" | "city" | "certificate" | "table";

/** A sample picture: its scene and shape. The asset id is filled in once the scene is drawn into the artwork store. */
export type SamplePic = { scene: SampleScene; w: number; h: number; caption: string };

export type Sample = { id: string; kind: string; layout: MemorialLayoutId; title: string; date: string; categories: string[]; story: string; pics: SamplePic[]; extra?: Partial<MemorialEntry> };

const P = (...paras: string[]) => paras.join("\n\n");

export const SAMPLES: Sample[] = [
  {
    id: "graduation", kind: "Graduation", layout: "photo-celebration", title: "I Did It", date: "May 17, 2025", categories: ["Education", "Completed Assignment"],
    story: P("Eleven years after I first enrolled, I walked across the stage. Every night class, every early morning paper, every semester I almost quit — God carried me through all of it.", "My mother was in the third row, crying before they even called my name."),
    pics: [{ scene: "graduation", w: 1600, h: 2000, caption: "Commencement day" }, { scene: "family", w: 1600, h: 1200, caption: "Mom in the third row" }],
    extra: { design: { statement: "Class of 2025", milestone: "2025" } },
  },
  {
    id: "business", kind: "Business", layout: "provision-record", title: "Registered My Business", date: "March 3, 2024", categories: ["Business", "Obedience", "Provision"],
    story: P("For two years I kept the business name written on an index card on my mirror. I was afraid it wasn't really from God, or that I would fail in front of everyone.", "On a Tuesday morning I filed the paperwork during my lunch break. The fee was exactly what had come in from the side order the week before — not a dollar more.", "The first payment arrived nine days later: a small order from a woman I had never met, who said she had been praying for someone to make exactly this."),
    pics: [{ scene: "certificate", w: 1500, h: 1940, caption: "Certificate of organization" }, { scene: "letter", w: 1800, h: 600, caption: "The first payment" }],
    extra: { design: { statement: "The first payment arrived nine days later." } },
  },
  {
    id: "answered", kind: "Answered prayer", layout: "full-testimony", title: "The Door Opened", date: "October 2023", categories: ["Answered Prayer", "Provision"],
    story: P("We had been praying about the apartment for four months. Every application came back the same way, and I started to wonder whether I had heard Him at all.", "Then a neighbor mentioned that her landlord was looking for quiet tenants. No application fee, no waiting list. We signed the lease on the same day our old one ended.", "I learned that He is never late, even when He is not early."),
    pics: [{ scene: "sunrise", w: 2000, h: 1300, caption: "The first morning in the new place" }],
    extra: { design: { pullQuote: "He is never late, even when He is not early.", dropCap: true }, scriptures: [{ ref: "Psalm 27:13", why: "", origin: "mine", approved: true }] },
  },
  {
    id: "ministry", kind: "Ministry", layout: "long-form", title: "Our First Gathering", date: "January 12, 2025", categories: ["Ministry Milestone", "Obedience"],
    story: P(
      "We set out twelve chairs and prayed that someone would sit in them. Fourteen people came, and we ran out of chairs before the first song ended.",
      "I had planned a teaching on Psalm 23, but halfway through the worship a woman near the back began to weep. We stopped and prayed for her instead, and the whole room shifted.",
      "Afterwards three people asked when we would meet again. I hadn't planned a second meeting. We met again the following Tuesday, and every Tuesday since.",
      "LOOKING BACK",
      "What I remember most is not the crowd but the quiet before anyone arrived — the empty chairs, the coffee too hot to drink, and the sense that He was already in the room.",
      "I wrote in my journal that night: we did not build this; we only set out the chairs.",
    ),
    pics: [{ scene: "stage", w: 1800, h: 1200, caption: "Tuesday night worship" }, { scene: "table", w: 1400, h: 1400, caption: "Coffee before the first gathering" }],
    extra: { design: { callout: { ref: "Zechariah 4:10", text: "For who has despised the day of small things?" } } },
  },
  {
    id: "family", kind: "Family", layout: "victory-collage", title: "A Summer of Firsts", date: "Summer 2024", categories: ["Family", "Unexpected Blessing"],
    story: P("The summer we thought we couldn't afford a single trip became the summer of firsts: the first swim lesson, the first fish, the first time all three kids slept through a thunderstorm.", "Most of it cost nothing at all."),
    pics: [{ scene: "family", w: 1600, h: 1200, caption: "First fish" }, { scene: "mountain", w: 1200, h: 1600, caption: "The overlook" }, { scene: "flowers", w: 1400, h: 1400, caption: "Grandma's garden" }, { scene: "sunrise", w: 1600, h: 1100, caption: "Lake morning" }],
  },
  {
    id: "creative", kind: "Creative", layout: "it-is-finished", title: "The Book Is Finished", date: "August 30, 2025", categories: ["Creativity", "Completed Assignment"],
    story: P("Four drafts, two abandoned titles and one very patient editor later, the manuscript is finished. I typed the last sentence at 5:40 in the morning and sat in the quiet for a long time.", "It is finished — not perfect, but finished, and offered back to Him."),
    pics: [{ scene: "studio", w: 1500, h: 2000, caption: "The last page" }],
    extra: { design: { milestone: "It Is Finished" } },
  },
  {
    id: "prophetic", kind: "Prophetic confirmation", layout: "god-spoke-it", title: "The Word About the Bridge", date: "April 2024", categories: ["Prophetic Fulfillment"],
    story: P("I didn't understand the picture when I shared it. I only knew to say it."),
    pics: [{ scene: "city", w: 1800, h: 1100, caption: "" }],
    extra: {
      prophetic: {
        kind: "confirmed", fulfillment: "possible", anonymize: true, anonymousAs: "a sister in Christ",
        fields: {
          dateSpoken: "April 7, 2024", originalWord: "I see you standing at the start of a bridge that is still being built. Keep walking; the planks are being laid as your feet come down.",
          circumstances: "A Sunday evening prayer line; I had never met her before.", interpretation: "I thought it was about patience in a long season.",
          dateFulfilled: "September 2024", whatOccurred: "She later wrote that she had taken a job overseas without every detail in place, and that each step came together as she went.",
          learnedGod: "He speaks to people I don't know about things I can't see, and asks me only to say what I see.",
        },
      },
    } as Partial<MemorialEntry>,
  },
  {
    id: "annual", kind: "Annual recap", layout: "year-of-done", title: "Year of Done 2025", date: "December 31, 2025", categories: ["Personal Milestone", "Completed Assignment"],
    story: P("SIGNIFICANT MILESTONES\n• Graduated after eleven years\n• Started the Tuesday gathering\n• Finished the manuscript", "ANSWERED PRAYERS\n• The apartment, on the very day we needed it\n• Mom's recovery", "WHAT I AM CARRYING FORWARD\n• Set out the chairs; let Him fill the room."),
    pics: [{ scene: "graduation", w: 1200, h: 1600, caption: "May" }, { scene: "stage", w: 1600, h: 1100, caption: "January" }, { scene: "studio", w: 1200, h: 1600, caption: "August" }, { scene: "flowers", w: 1400, h: 1400, caption: "June" }, { scene: "sunrise", w: 1600, h: 1100, caption: "October" }, { scene: "family", w: 1600, h: 1200, caption: "July" }],
    extra: { design: { milestone: "2025", statement: "A year of finished things." } },
  },
];

/** A sample as a memorial entry; `assetFor` gives the artwork store id of each drawn scene. */
export function sampleEntry(s: Sample, assetFor: (p: SamplePic, i: number) => string): MemorialEntry {
  const media: MemorialMedia[] = s.pics.map((p, i) => ({ id: `sample-${s.id}-${i}`, assetId: assetFor(p, i), name: `${p.scene}.png`, mime: "image/png", w: p.w, h: p.h, caption: p.caption, kind: "photo", fit: "fill", crop: { x: 0.5, y: 0.5, zoom: 1 } }));
  return newEntry({
    id: `sample-${s.id}`, title: s.title, layout: s.layout, status: "memorialized", categories: s.categories, media,
    sources: [{ id: "s", kind: "typed", text: s.story, addedAt: "2026-01-01T00:00:00Z" }],
    fields: { eventDate: { value: s.date, origin: "mine" } }, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    ...(s.extra ?? {}),
  });
}
