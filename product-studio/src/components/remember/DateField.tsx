/**
 * A date question: clicking it (or 📅) brings up the calendar; a picked day is written out as
 * "March 3, 2024". Typing still works for dates that aren't one day ("Summer 2024", "March 2026").
 */
import { useRef, type CSSProperties } from "react";

/** "2024-03-03" → "March 3, 2024" (the day as picked, never shifted by time zone). */
export function formatPicked(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

/** The day a typed date names, for the calendar to open on ("" when it isn't one day). */
export function isoOf(text: string): string {
  const t = text.trim();
  if (!t || !/\b\d{1,2}\b/.test(t.replace(/\b(19|20)\d{2}\b/, "")) || !/\b(19|20)\d{2}\b/.test(t)) return "";
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const canPick = typeof HTMLInputElement !== "undefined" && "showPicker" in HTMLInputElement.prototype;

export function DateField({ value, onChange, ariaLabel, placeholder = "Pick a day, or type e.g. Summer 2024", style, testId }: {
  value: string; onChange: (v: string) => void; ariaLabel: string; placeholder?: string; style?: CSSProperties; testId?: string;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const open = () => {
    const p = picker.current;
    if (!p) return;
    try { p.showPicker(); } catch { p.focus(); }
  };
  return (
    <span className="remember-date" style={style} data-testid={testId}>
      <input value={value} onChange={(e) => onChange(e.target.value)} onClick={canPick ? open : undefined} aria-label={ariaLabel} placeholder={placeholder} />
      <input
        ref={picker} type="date" value={isoOf(value)} onChange={(e) => e.target.value && onChange(formatPicked(e.target.value))}
        className={canPick ? "remember-date__picker" : "remember-date__fallback"} aria-label={`${ariaLabel}: calendar`} tabIndex={canPick ? -1 : 0} data-testid={testId ? `${testId}-calendar` : undefined}
      />
      {canPick && <button type="button" className="btn btn--ghost remember-date__btn" onClick={open} aria-label={`Open the calendar for ${ariaLabel}`} title="Open the calendar">📅</button>}
    </span>
  );
}
