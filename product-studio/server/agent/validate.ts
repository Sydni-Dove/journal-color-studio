/**
 * Checks a finished PDF before an agent can download it (Codex's PyMuPDF checks, in pdf-lib):
 * it opens as a PDF, has the page count the studio reported, every Color Studio page carries its
 * artwork image, and every Product Studio font is embedded (a printer never substitutes fonts).
 */
import { PDFDocument, PDFDict, PDFName, PDFArray, PDFRef, type PDFObject } from "pdf-lib";

export type Checked = { pages: number; widthPt: number; heightPt: number; fonts: number; images: number };

export class InvalidPdf extends Error {}

export async function validatePdf(bytes: Uint8Array, expectedPages: number, product: boolean): Promise<Checked> {
  let doc: PDFDocument;
  try { doc = await PDFDocument.load(bytes, { updateMetadata: false }); } catch { throw new InvalidPdf("Not a readable PDF"); }
  const pages = doc.getPages();
  if (!pages.length || pages.length !== expectedPages) throw new InvalidPdf(`Page count mismatch (${pages.length} of ${expectedPages})`);
  const look = (o: PDFObject | undefined) => (o instanceof PDFRef ? doc.context.lookup(o) : o);
  const dict = (o: PDFObject | undefined) => { const v = look(o); return v instanceof PDFDict ? v : undefined; };
  const seenFonts = new Set<PDFDict>();
  let images = 0;

  const embedded = (font: PDFDict): boolean => {
    const subtype = font.get(PDFName.of("Subtype"))?.toString();
    if (subtype === "/Type3") return !!dict(font.get(PDFName.of("CharProcs")));
    if (subtype === "/Type0") {
      const kids = look(font.get(PDFName.of("DescendantFonts")));
      const kid = kids instanceof PDFArray ? dict(kids.get(0)) : undefined;
      return !!kid && embedded(kid);
    }
    const fd = dict(font.get(PDFName.of("FontDescriptor")));
    return !!fd && ["FontFile", "FontFile2", "FontFile3"].some(k => fd.has(PDFName.of(k)));
  };

  /** Images and fonts used by a resource dictionary, following form XObjects. */
  const scan = (res: PDFDict | undefined, depth: number): { img: number; bad: number } => {
    let img = 0, bad = 0;
    if (!res || depth > 8) return { img, bad };
    const fonts = dict(res.get(PDFName.of("Font")));
    for (const [, ref] of fonts?.entries() ?? []) {
      const f = dict(ref);
      if (!f || seenFonts.has(f)) continue;
      seenFonts.add(f);
      if (!embedded(f)) bad++;
    }
    const xo = dict(res.get(PDFName.of("XObject")));
    for (const [, ref] of xo?.entries() ?? []) {
      const x = look(ref) as { dict?: PDFDict } | undefined;
      const d = x?.dict;
      const sub = d?.get(PDFName.of("Subtype"))?.toString();
      if (sub === "/Image") img++;
      else if (sub === "/Form") { const r = scan(dict(d!.get(PDFName.of("Resources"))), depth + 1); img += r.img; bad += r.bad; }
    }
    return { img, bad };
  };

  pages.forEach((p, i) => {
    const { img, bad } = scan(dict(p.node.get(PDFName.of("Resources"))) ?? p.node.Resources(), 0);
    images += img;
    if (product && bad) throw new InvalidPdf(`Unembedded font on page ${i + 1}`);
    if (!product && !img) throw new InvalidPdf(`Missing page image on page ${i + 1}`);
  });
  const { width, height } = pages[0].getSize();
  return { pages: pages.length, widthPt: Math.round(width * 100) / 100, heightPt: Math.round(height * 100) / 100, fonts: seenFonts.size, images };
}
