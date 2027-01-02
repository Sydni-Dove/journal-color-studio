/**
 * Home-screen lists kept in this browser beside the saved work, never inside it: saved projects, coloring books
 * and cover sets keep exactly the shape they had (the simplification map, 2027-01-02: "projects migrate unchanged").
 *   archived   products hidden from My products until shown again (Archive comes before Delete)
 *   exports    the last exports made on this device (what, when), for "Recent exports"
 */
export type HomeKind = "project" | "coloring-book" | "cover-set";
const ARCHIVE_KEY = "dove-product-studio:v1:archived";
const EXPORTS_KEY = "dove-product-studio:v1:recent-exports";
const MAX_EXPORTS = 12;

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    return v ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: the list is a convenience only */
  }
};

const archiveId = (kind: HomeKind, id: string) => `${kind}:${id}`;
export function archivedSet(): Set<string> {
  const v = read<unknown>(ARCHIVE_KEY, []);
  return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
}
export const isArchived = (set: Set<string>, kind: HomeKind, id: string) => set.has(archiveId(kind, id));
export function setArchived(kind: HomeKind, id: string, archived: boolean): Set<string> {
  const s = archivedSet();
  if (archived) s.add(archiveId(kind, id));
  else s.delete(archiveId(kind, id));
  write(ARCHIVE_KEY, [...s]);
  return s;
}

export type RecentExport = { projectId: string; name: string; what: string; at: string };
export function recentExports(): RecentExport[] {
  const v = read<unknown>(EXPORTS_KEY, []);
  return Array.isArray(v) ? v.filter((x): x is RecentExport => !!x && typeof x === "object" && typeof (x as RecentExport).projectId === "string" && typeof (x as RecentExport).at === "string") : [];
}
export function logExport(e: Omit<RecentExport, "at">, at = new Date().toISOString()): void {
  write(EXPORTS_KEY, [{ ...e, at }, ...recentExports()].slice(0, MAX_EXPORTS));
}
