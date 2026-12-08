/** The studio's fonts, for the coloring book's page typography (applied only when Product Studio assembles pages). */
import { FontOptions } from "../FontOptions";

/** A font menu: grouped by kind, alphabetical in each (the current font always listed). */
export function FontPick({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
        <FontOptions current={value} />
      </select>
    </label>
  );
}
