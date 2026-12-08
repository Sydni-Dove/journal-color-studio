/** The <option>s of a font menu: grouped by kind (Serif, Sans Serif, Script, Handwritten, Display), alphabetical in each. */
import type { FontCategory } from "../types/tokens";
import { fontGroups } from "../presets/typography/typography";

export function FontOptions({ kinds, current }: { kinds?: FontCategory[]; current?: string }) {
  const groups = fontGroups(kinds);
  const listed = new Set(groups.flatMap((g) => g.fonts.map((f) => f.family)));
  return (
    <>
      {current && !listed.has(current) && <option value={current}>{current}</option>}
      {groups.map((g) => (
        <optgroup key={g.category} label={g.heading}>
          {g.fonts.map((f) => <option key={f.family} value={f.family}>{f.family}</option>)}
        </optgroup>
      ))}
    </>
  );
}
