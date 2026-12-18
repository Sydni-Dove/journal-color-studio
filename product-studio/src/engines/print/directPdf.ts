/**
 * A PDF made right here in the browser, without the print window: for iPhones (where the print window can be
 * blocked or never report back) and automated browsers (where print opens nothing at all — headless Chromium
 * reports "printed" at once and produces no file).
 *
 * Each printed sheet (the same #print-root tree the print window would use) is drawn into an image: the sheet's
 * markup goes inside an SVG <foreignObject> with the studio's own styles, its fonts and its images all carried
 * inside (so nothing loads from elsewhere while drawing), then onto a canvas at the chosen resolution, as JPEG.
 * The JPEGs become the pages of a PDF written here (no library): one picture per page, at the sheet's exact size.
 *
 * Text in this PDF is part of the picture (not selectable). The print window stays the way to a vector PDF.
 */
import { ExportStepError, exportLimits, seconds, withRetry, withTimeout } from "./guard";

// ---- PDF writer ------------------------------------------------------------------------------

export type PdfPage = { jpeg: Uint8Array; pxW: number; pxH: number; widthIn: number; heightIn: number };

/** A PDF with one full-page JPEG per page, at each page's size in inches. */
export function writeImagePdf(pages: PdfPage[]): Blob {
  const enc = new TextEncoder();
  const parts: BlobPart[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (p: Uint8Array | string) => {
    const b = typeof p === "string" ? enc.encode(p) : p;
    parts.push(b as BlobPart);
    length += b.length;
  };
  const object = (n: number, body: string | (() => void)) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    if (typeof body === "string") push(body);
    else body();
    push("\nendobj\n");
  };
  push("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  // 1 catalog, 2 page tree, then three objects per page: page, content, image.
  const kids = pages.map((_, k) => `${3 + k * 3} 0 R`).join(" ");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`);
  pages.forEach((p, k) => {
    const n = 3 + k * 3;
    const w = +(p.widthIn * 72).toFixed(3), h = +(p.heightIn * 72).toFixed(3);
    const draw = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    object(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(n + 2, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${p.pxW} /Height ${p.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
      push(p.jpeg);
      push("\nendstream");
    });
  });
  const count = 3 + pages.length * 3;
  const xref = length;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}

// ---- Carrying fonts, styles and images inside the drawing ------------------------------------

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

async function fetchDataUrl(url: string, ms: number): Promise<string> {
  if (url.startsWith("data:")) return url;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`${res.status}`);
    return await toDataUrl(await res.blob());
  } finally {
    clearTimeout(timer);
  }
}

/** Every url(...) in `css` (fonts) replaced with the file itself. */
async function inlineCssUrls(css: string, base: string, ms: number, memo: Map<string, Promise<string>>): Promise<string> {
  const urls = [...new Set([...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).filter((u) => !u.startsWith("data:") && !u.startsWith("#")))];
  const resolved = await Promise.all(
    urls.map(async (u) => {
      const abs = new URL(u, base).href;
      if (!memo.has(abs)) memo.set(abs, fetchDataUrl(abs, ms));
      return [u, await memo.get(abs)!] as const;
    }),
  );
  let out = css;
  for (const [u, data] of resolved) out = out.split(u).join(data);
  return out;
}

/** The studio's own styles as text, with print-only rules applied (a PDF is print), and its fonts inside. */
export async function collectStyles(fontCss: { css: string; base: string }[]): Promise<string> {
  const { fontsMs } = exportLimits();
  const memo = new Map<string, Promise<string>>();
  const rules: string[] = [];
  const walk = (list: CSSRuleList) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule) {
        if (/\bprint\b/.test(rule.media.mediaText)) walk(rule.cssRules);
        else rules.push(rule.cssText);
      } else if (rule instanceof CSSFontFaceRule) {
        // Fonts come from `fontCss` (only the ones the pages use), not from every face the studio declares.
      } else rules.push(rule.cssText);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules);
    } catch {
      // A stylesheet from another site (Google Fonts) can't be read here; its fonts arrive through `fontCss`.
    }
  }
  try {
    const fonts = await withTimeout(
      Promise.all(fontCss.map((f) => inlineCssUrls(f.css, f.base, fontsMs, memo))),
      fontsMs * 2,
      () => new ExportStepError("fonts", `The fonts took longer than ${seconds(fontsMs * 2)} to load.`),
    );
    return [...fonts, ...rules].join("\n");
  } catch (e) {
    if (e instanceof ExportStepError) throw e;
    throw new ExportStepError("fonts", `A font could not be loaded (${(e as Error).message || "network error"}). Check the connection and try again, or use Print.`);
  }
}

/** The CSS text for `href` (a Google Fonts stylesheet), with a time limit and one retry. */
export async function fetchFontCss(href: string): Promise<{ css: string; base: string }> {
  const { fontsMs } = exportLimits();
  const css = await withRetry(() =>
    withTimeout(
      fetch(href).then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.text();
      }),
      fontsMs,
      () => new ExportStepError("fonts", `The fonts took longer than ${seconds(fontsMs)} to load.`),
    ),
  ).catch((e) => {
    if (e instanceof ExportStepError) throw e;
    throw new ExportStepError("fonts", `The fonts could not be loaded (${(e as Error).message || "network error"}). Check the connection and try again, or use Print.`);
  });
  return { css, base: href };
}

/** A copy of `sheet` with every <image> carrying its picture (blob: and site links don't load inside a drawing). */
async function inlineImages(sheet: Element, memo: Map<string, Promise<string>>, ms: number): Promise<Element> {
  const copy = sheet.cloneNode(true) as Element;
  const imgs = [...copy.querySelectorAll("image")];
  await Promise.all(
    imgs.map(async (img) => {
      const href = img.getAttribute("href") ?? img.getAttribute("xlink:href");
      if (!href || href.startsWith("data:")) return;
      const abs = new URL(href, location.href).href;
      if (!memo.has(abs)) memo.set(abs, fetchDataUrl(abs, ms));
      img.setAttribute("href", await memo.get(abs)!);
      img.removeAttribute("xlink:href");
    }),
  );
  return copy;
}

// ---- Drawing a sheet -------------------------------------------------------------------------

/** The largest canvas an iPhone will draw (Safari's 16.7 megapixel limit, with room to spare). */
export const MAX_CANVAS_PX = 16_000_000;

/** Pixel size for a sheet at `dpi`, shrunk to stay under the phone canvas limit. */
export function sheetPixels(widthIn: number, heightIn: number, dpi: number): { w: number; h: number } {
  let w = Math.round(widthIn * dpi), h = Math.round(heightIn * dpi);
  if (w * h > MAX_CANVAS_PX) {
    const k = Math.sqrt(MAX_CANVAS_PX / (w * h));
    w = Math.floor(w * k);
    h = Math.floor(h * k);
  }
  return { w, h };
}

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("the page drawing could not be read"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

async function drawSheet(sheet: Element, styles: string, widthIn: number, heightIn: number, dpi: number, quality: number, memo: Map<string, Promise<string>>): Promise<PdfPage> {
  const { pageDrawMs } = exportLimits();
  const copy = await inlineImages(sheet, memo, pageDrawMs);
  copy.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  const markup = new XMLSerializer().serializeToString(copy);
  const cssW = widthIn * 96, cssH = heightIn * 96;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cssW}" height="${cssH}" viewBox="0 0 ${cssW} ${cssH}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;width:${cssW}px;height:${cssH}px;overflow:hidden">` +
    `<style>${styles.replace(/<\/style/gi, "<\\/style")}</style>${markup}</div></foreignObject></svg>`;
  const img = await loadSvg(svg);
  // Safari can paint a foreignObject drawing before its images are ready on the first draw; decoding first helps.
  await img.decode().catch(() => undefined);
  const { w, h } = sheetPixels(widthIn, heightIn, dpi);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("this device has no room to draw the page");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
  // Give the memory back at once: a phone holds only a few full-size canvases.
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error("this device has no room to draw the page");
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), pxW: w, pxH: h, widthIn, heightIn };
}

export type DirectPdfOptions = {
  dpi: number;
  quality?: number;
  onProgress?: (done: number, total: number) => void;
  isCancelled?: () => boolean;
};

/**
 * The PDF of every printed sheet in `root` (#print-root), drawn one at a time (so a phone holds one page in
 * memory, plus the finished JPEGs). Each sheet has a time limit and one retry.
 */
export async function buildDirectPdf(root: HTMLElement, styles: string, opts: DirectPdfOptions): Promise<Blob> {
  const { pageDrawMs } = exportLimits();
  const sheets = [...root.querySelectorAll<HTMLElement>(".ps-print-sheet")];
  if (!sheets.length) throw new ExportStepError("pages", "There are no pages to save.");
  const memo = new Map<string, Promise<string>>();
  const pages: PdfPage[] = [];
  for (const [k, sheet] of sheets.entries()) {
    if (opts.isCancelled?.()) throw new ExportStepError("pdf", "Stopped.");
    const widthIn = parseFloat(sheet.style.width), heightIn = parseFloat(sheet.style.height);
    try {
      pages.push(
        await withRetry(() =>
          withTimeout(drawSheet(sheet, styles, widthIn, heightIn, opts.dpi, opts.quality ?? 0.9, memo), pageDrawMs, () => new Error(`it took longer than ${seconds(pageDrawMs)}`)),
        ),
      );
    } catch (e) {
      throw new ExportStepError("pdf", `Page ${k + 1} could not be drawn: ${(e as Error).message}. Try the lower quality, or use Print.`);
    }
    opts.onProgress?.(k + 1, sheets.length);
    // Let the button's page count paint between pages.
    await new Promise((r) => setTimeout(r, 0));
  }
  return writeImagePdf(pages);
}
