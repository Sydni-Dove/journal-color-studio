/**
 * REMEMBER design styles and layout variations (refinement brief §3–5).
 *
 * A STYLE is a whole visual experience, not a color swap: its type pairing, its paper and colors, how a page opens
 * (header treatment), how pictures are framed, which ornaments it uses (gold rules, botanical sprigs, tape, paper
 * texture), drop caps and caption lettering. Every treatment can be switched per page (EntryDesign) and every color
 * and font stays editable in the editor. Colors come from the Dove Expressions brand palettes; the few style tints
 * (cream and kraft papers, sepia ink) are noted where used.
 *
 * A VARIATION is a different composition of the same layout (Photo Celebration: full-page photograph, two-image
 * spread, oversized text, three-photo collage, minimal caption …). Layouts keep their ids; variations are optional.
 */
import type { ColorTokens } from "../../types/tokens";
import type { DesignStyleId, FrameStyle, MemorialLayoutId } from "./model";

export type HeaderStyle = "classic" | "editorial" | "oversized" | "eyebrow" | "yearbook" | "minimal";
export type RuleStyle = "gold-hair" | "double" | "short" | "none";
export type Texture = "none" | "dots" | "lines" | "grid";

export type DesignStyle = {
  id: DesignStyleId;
  label: string;
  hint: string;
  paletteId: string;
  /** Style tints over the palette (paper, ink), applied as editable color overrides. */
  colors?: Partial<ColorTokens>;
  paper?: "palette" | "white";
  fonts: { heading: string; body: string; script: string; caption: string };
  header: HeaderStyle;
  frame: Exclude<FrameStyle, "style">;
  rule: RuleStyle;
  tape: boolean;
  botanical: boolean;
  texture: Texture;
  dropCap: boolean;
  handwrittenCaptions: boolean;
  titleCaps: boolean;
  titleTracking: number;
  /** Type sizes (pt) and line spacing that read comfortably in print at this style. */
  sizes: { title: number; body: number; date: number; label: number; lead: number };
};

export const DESIGN_STYLES: DesignStyle[] = [
  {
    id: "luxury-editorial", label: "Luxury Editorial", hint: "Magazine feature pages: oversized serif headlines set left, gold hairlines, drop caps, pictures edge to edge.",
    paletteId: "dove-charcoal", paper: "white", fonts: { heading: "Playfair Display", body: "Lora", script: "Pinyon Script", caption: "Lora" },
    header: "editorial", frame: "none", rule: "gold-hair", tape: false, botanical: false, texture: "none", dropCap: true, handwrittenCaptions: false, titleCaps: false, titleTracking: -0.01,
    sizes: { title: 34, body: 11, date: 9, label: 8.5, lead: 1.55 },
  },
  {
    id: "classic-memorial", label: "Classic Memorial Book", hint: "Timeless and centered: a garland sprig, thin frames, a warm cream page.",
    paletteId: "dove-signature", colors: { background: "#FBF7F0" }, fonts: { heading: "Cormorant Garamond", body: "EB Garamond", script: "Great Vibes", caption: "Cormorant Garamond" },
    header: "classic", frame: "thin", rule: "short", tape: false, botanical: true, texture: "none", dropCap: false, handwrittenCaptions: false, titleCaps: false, titleTracking: 0,
    sizes: { title: 30, body: 12, date: 11, label: 10, lead: 1.5 },
  },
  {
    id: "modern-scrapbook", label: "Modern Scrapbook", hint: "Polaroid frames, washi tape, handwritten captions and a dotted page.",
    paletteId: "dove-coral", colors: { background: "#FFFBF7" }, fonts: { heading: "DM Serif Display", body: "Work Sans", script: "Caveat", caption: "Caveat" },
    header: "eyebrow", frame: "polaroid", rule: "none", tape: true, botanical: false, texture: "dots", dropCap: false, handwrittenCaptions: true, titleCaps: false, titleTracking: 0,
    sizes: { title: 30, body: 10.5, date: 9, label: 13, lead: 1.55 },
  },
  {
    id: "vintage-keepsake", label: "Vintage Keepsake", hint: "Aged paper, sepia ink, matted pictures, double rules and pressed-flower sprigs.",
    paletteId: "dove-signature", colors: { background: "#F3EBDD", text: "#3A2A20", mutedText: "rgba(58, 42, 32, 0.7)", border: "#7A5C3E" }, fonts: { heading: "Playfair Display SC", body: "Cardo", script: "Pinyon Script", caption: "Dancing Script" },
    header: "classic", frame: "mat", rule: "double", tape: false, botanical: true, texture: "lines", dropCap: true, handwrittenCaptions: true, titleCaps: false, titleTracking: 0.04,
    sizes: { title: 28, body: 11.5, date: 10, label: 12, lead: 1.5 },
  },
  {
    id: "feminine-botanical", label: "Feminine Botanical", hint: "Blush paper, script accents, flowing sprigs and soft double frames.",
    paletteId: "dove-blush", fonts: { heading: "Cormorant Garamond", body: "Lora", script: "Great Vibes", caption: "Cormorant Garamond" },
    header: "classic", frame: "double", rule: "short", tape: false, botanical: true, texture: "none", dropCap: false, handwrittenCaptions: false, titleCaps: false, titleTracking: 0.01,
    sizes: { title: 32, body: 11, date: 11, label: 10.5, lead: 1.55 },
  },
  {
    id: "minimalist-photo", label: "Minimalist Photography", hint: "Gallery white space: large unframed pictures, small tracked capitals, nothing extra.",
    paletteId: "dove-charcoal", paper: "white", colors: { primary: "#1B1717", accent: "#1B1717" }, fonts: { heading: "Tenor Sans", body: "Lora", script: "Lora", caption: "Tenor Sans" },
    header: "minimal", frame: "none", rule: "none", tape: false, botanical: false, texture: "none", dropCap: false, handwrittenCaptions: false, titleCaps: true, titleTracking: 0.18,
    sizes: { title: 20, body: 10.5, date: 8, label: 7.5, lead: 1.6 },
  },
  {
    id: "burgundy-gold", label: "Burgundy and Gold", hint: "The Dove Signature: burgundy titles in Cinzel, gold double rules and gold-framed pictures.",
    paletteId: "dove-signature", fonts: { heading: "Cinzel", body: "Lora", script: "Pinyon Script", caption: "Lora" },
    header: "classic", frame: "double", rule: "double", tape: false, botanical: false, texture: "none", dropCap: true, handwrittenCaptions: false, titleCaps: false, titleTracking: 0.06,
    sizes: { title: 26, body: 11.5, date: 11, label: 9, lead: 1.5 },
  },
  {
    id: "annual-yearbook", label: "Annual Yearbook", hint: "Bold year-in-review pages: a color title band, oversized numbers and matted collages.",
    paletteId: "dove-signature", paper: "white", fonts: { heading: "Bebas Neue", body: "Montserrat", script: "Caveat", caption: "Montserrat" },
    header: "yearbook", frame: "mat", rule: "none", tape: false, botanical: false, texture: "grid", dropCap: false, handwrittenCaptions: false, titleCaps: true, titleTracking: 0.04,
    sizes: { title: 40, body: 9.5, date: 10, label: 7.5, lead: 1.55 },
  },
  {
    id: "clean-print", label: "Clean Print-Friendly", hint: "Light ink for home printers: no fills or textures, thin lines, generous type.",
    paletteId: "dove-charcoal", paper: "white", fonts: { heading: "Libre Baskerville", body: "Lato", script: "Libre Baskerville", caption: "Lato" },
    header: "classic", frame: "thin", rule: "short", tape: false, botanical: false, texture: "none", dropCap: false, handwrittenCaptions: false, titleCaps: false, titleTracking: 0,
    sizes: { title: 24, body: 11.5, date: 10, label: 9, lead: 1.5 },
  },
  {
    id: "custom", label: "Custom Design", hint: "Your own fonts and palette, with any treatment switched on per page.",
    paletteId: "dove-signature", fonts: { heading: "Playfair Display", body: "Lora", script: "Great Vibes", caption: "Lora" },
    header: "editorial", frame: "thin", rule: "gold-hair", tape: false, botanical: false, texture: "none", dropCap: false, handwrittenCaptions: false, titleCaps: false, titleTracking: 0,
    sizes: { title: 30, body: 11, date: 10, label: 9, lead: 1.5 },
  },
];
export const designStyle = (id: string | undefined): DesignStyle => DESIGN_STYLES.find((s) => s.id === id) ?? DESIGN_STYLES[6];

/** Older books chose a color preset: each maps to the closest style. */
export const STYLE_FOR_PRESET: Record<string, DesignStyleId> = {
  "burgundy-gold": "burgundy-gold", "cream-editorial": "classic-memorial", "black-gold": "luxury-editorial", "navy-bronze": "luxury-editorial", "soft-neutral": "feminine-botanical",
};

/** Layout variations (refinement §4). The first of each layout is its default. */
export const LAYOUT_VARIANTS: Record<MemorialLayoutId, { id: string; label: string }[]> = {
  "photo-celebration": [
    { id: "full-page", label: "Full-page photograph" }, { id: "two-image", label: "Two-image editorial spread" },
    { id: "oversized", label: "Oversized celebratory text" }, { id: "three-collage", label: "Three-photo milestone collage" }, { id: "minimal", label: "Minimal caption" },
  ],
  "full-testimony": [
    { id: "magazine", label: "Magazine photo and story" }, { id: "opening-image", label: "Large opening image" },
    { id: "spacious", label: "Spacious narrative" }, { id: "spread", label: "Elegant two-page spread" },
  ],
  "provision-record": [
    { id: "documents", label: "Document and screenshots, different sizes" }, { id: "certificate", label: "Certificate-focused" },
    { id: "statement", label: "Highlighted provision statement" }, { id: "flexible", label: "Evidence column, flexible story" },
  ],
  "year-of-done": [
    { id: "asymmetric", label: "Oversized year, asymmetrical collage" }, { id: "mosaic", label: "One large and many small" },
    { id: "grid", label: "Even collage grid" }, { id: "declaration", label: "Collage with annual declaration" },
  ],
  "long-form": [
    { id: "beside", label: "Image beside the story" }, { id: "within", label: "Image within the story" },
    { id: "columns", label: "Magazine columns" }, { id: "text", label: "Story with drop cap and pull quote" },
  ],
  "it-is-finished": [
    { id: "hero", label: "Large cover, prominent title" }, { id: "side", label: "Cover beside the reflection" }, { id: "before-after", label: "Before and after" },
  ],
  "god-spoke-it": [
    { id: "word-first", label: "The original word set apart" }, { id: "timeline", label: "Received → fulfilled timeline" }, { id: "image-story", label: "Image, story and reflection" },
  ],
  "victory-collage": [
    { id: "scrapbook", label: "Scrapbook" }, { id: "mixed", label: "Landscape and portrait mix" }, { id: "hero", label: "One hero, many small" }, { id: "grid", label: "Clean grid" },
  ],
};
/** The variation a page uses: the one chosen, or the one that suits its pictures. */
export function variantOf(layout: MemorialLayoutId, id: string | undefined, photos = 1): string {
  if (LAYOUT_VARIANTS[layout].some((v) => v.id === id)) return id!;
  if (layout === "photo-celebration") return photos >= 3 ? "three-collage" : photos === 2 ? "two-image" : photos === 1 ? "full-page" : "oversized";
  if (layout === "it-is-finished") return "hero";
  if (layout === "long-form") return photos ? "beside" : "text";
  return LAYOUT_VARIANTS[layout][0].id;
}
