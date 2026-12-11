/**
 * Download a PDF file directly — no print window.
 *
 * The browser's print window can only be finished by a person, so assistants
 * (and anyone in a hurry) could not save a PDF. This renders the same print
 * tree the print path uses (PrintSheets, same plan), paints each sheet to a
 * 300 DPI image and puts the images into a PDF at the sheet's exact size,
 * then saves it as an ordinary download.
 *
 * Trade-off: pages are images at 300 DPI (print-shop quality), not live text.
 * The print path stays for anyone who wants text kept as text.
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { getFontEmbedCSS, toCanvas } from "html-to-image";
import { jsPDF } from "jspdf";
import type { ResolvedDocument } from "../../engines/document/resolve";
import type { PrintPlan } from "../../engines/print/printPlan";
import { PrintSheets } from "./PrintDocument";
import { artReady } from "./ExportDialog";

export const PDF_DPI = 300;
const CSS_DPI = 96;

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (k: number) => (k <= 0 ? resolve() : requestAnimationFrame(() => step(k - 1)));
    step(n);
  });

/** A safe file name: letters, digits, spaces, dot, dash and underscore only. */
export function pdfFileName(title: string, paperLabel: string): string {
  const clean = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim();
  return `${clean(title) || "Product"} - ${clean(paperLabel)}.pdf`;
}

/** Builds the PDF for one plan and returns it as a Blob. */
export async function renderPdf(
  doc: ResolvedDocument,
  plan: PrintPlan,
  onProgress?: (done: number, total: number) => void,
): Promise<Blob> {
  const host = document.createElement("div");
  host.className = "ps-pdf-capture";
  host.setAttribute("aria-hidden", "true");
  // Laid out (so it can be painted) but far off screen.
  host.style.cssText = "position:fixed;left:-100000px;top:0;pointer-events:none;";
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<PrintSheets doc={doc} plan={plan} />));
    await document.fonts.ready;
    await artReady(host);
    await frames(2);
    const sheets = [...host.querySelectorAll<HTMLElement>(".ps-print-sheet")];
    if (!sheets.length) throw new Error("Nothing to export.");
    const w = plan.sheetWidthIn, h = plan.sheetHeightIn;
    const pdf = new jsPDF({ unit: "in", format: [w, h], orientation: w > h ? "landscape" : "portrait", compress: true });
    pdf.setProperties({ title: doc.project.name ?? "Product", creator: "Dove Expressions Product Studio" });
    // Fonts are gathered once for the whole file, not once per sheet.
    const fontEmbedCSS = await getFontEmbedCSS(sheets[0]).catch(() => "");
    const pixelRatio = PDF_DPI / CSS_DPI;
    for (let k = 0; k < sheets.length; k++) {
      const canvas = await toCanvas(sheets[k], { pixelRatio, backgroundColor: "#ffffff", fontEmbedCSS, cacheBust: false });
      const img = canvas.toDataURL("image/jpeg", 0.92);
      if (k > 0) pdf.addPage([w, h], w > h ? "landscape" : "portrait");
      pdf.addImage(img, "JPEG", 0, 0, w, h, undefined, "FAST");
      canvas.width = canvas.height = 0; // free the memory before the next sheet
      onProgress?.(k + 1, sheets.length);
      await frames(1);
    }
    return pdf.output("blob");
  } finally {
    root.unmount();
    host.remove();
  }
}

/** Saves a Blob as a normal browser download. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.dataset.testid = "pdf-download-link";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
