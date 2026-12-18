/**
 * Time limits and one retry for each step of an export, so a stuck image, font or page can never leave the
 * export button spinning: every step either finishes or fails with a message that names what went wrong.
 */

export type ExportStep = "artwork" | "uploads" | "fonts" | "pages" | "pdf";

/** A step of the export that did not finish. `message` is written for the person exporting. */
export class ExportStepError extends Error {
  constructor(readonly step: ExportStep, message: string) {
    super(message);
    this.name = "ExportStepError";
  }
}

/** Default limits (ms). Generous: a phone preparing a large painted cover can take a while. */
export const EXPORT_LIMITS = {
  /** One recolored artwork (watercolor, marble, floral …). */
  rasterMs: 45_000,
  /** Reading uploaded artwork back from this device's storage. */
  uploadsMs: 20_000,
  /** Fonts loading (the browser's own font loading, and fetching font files for a direct PDF). */
  fontsMs: 15_000,
  /** The print pages laid out with every image decoded. */
  pagesMs: 30_000,
  /** Drawing one page into the direct PDF. */
  pageDrawMs: 30_000,
};

/** The limits in force: the defaults, or shorter ones a test sets on `window.__psExportLimits`. */
export function exportLimits(): typeof EXPORT_LIMITS {
  const o = typeof window !== "undefined" ? (window as unknown as { __psExportLimits?: Partial<typeof EXPORT_LIMITS> }).__psExportLimits : undefined;
  return { ...EXPORT_LIMITS, ...(o ?? {}) };
}

/** `p`, or `fail()` once `ms` pass first. */
export function withTimeout<T>(p: Promise<T>, ms: number, fail: () => Error): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(fail()), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Runs `attempt`, and once more if it fails (`beforeRetry` clears what the first try left behind). */
export async function withRetry<T>(attempt: () => Promise<T>, beforeRetry?: () => void, retries = 1): Promise<T> {
  for (let n = 0; ; n++) {
    try {
      return await attempt();
    } catch (e) {
      if (n >= retries) throw e;
      beforeRetry?.();
    }
  }
}

export const seconds = (ms: number) => `${Math.round(ms / 1000)} seconds`;
