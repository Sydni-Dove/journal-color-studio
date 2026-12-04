/**
 * THE FEELER JOURNAL, embedded: the same page components Product Studio prints, packaged as one script for Journal Color
 * Studio (npm run build:feeler-embed → ../vendor/feeler/). Only the layout travels in it: the journal's words and art come
 * from the maker's pack at run time, and are never part of this file.
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { FeelerPackContext, FeelerThemeContext } from "../components/feeler/FeelerPackContext";
import { FeelerPageView } from "../components/feeler/FeelerPages";
import { parsePack, type FeelerPack } from "../presets/feelerJournal/pack";
import { DEFAULT_FEELER_SETTINGS, FEELER_ENTRY_OPTIONS, FEELER_SIZES, feelerPages, type FeelerPage, type FeelerSettings } from "../presets/feelerJournal/plan";
import { FEELER_COLOR_ROLES, FEELER_DESIGNED, FEELER_DESIGNED_LINE_OPACITY, isDesigned, type FeelerTheme } from "../presets/feelerJournal/theme";

export type ViewState = { pack: FeelerPack; settings: FeelerSettings; theme: FeelerTheme | null; pages: FeelerPage[] };

/** A view draws a list of pages into `container` (synchronously, so a print can follow at once). */
function createView(container: HTMLElement) {
  const root = createRoot(container);
  return {
    render(s: ViewState) {
      flushSync(() =>
        root.render(
          <FeelerPackContext.Provider value={s.pack}>
            <FeelerThemeContext.Provider value={s.theme}>
              {s.pages.map((p) => <FeelerPageView key={p.pdf} page={p} settings={s.settings} />)}
            </FeelerThemeContext.Provider>
          </FeelerPackContext.Provider>,
        ),
      );
    },
    destroy() {
      root.unmount();
    },
  };
}

(window as unknown as { FeelerEmbed: unknown }).FeelerEmbed = {
  createView, parsePack, feelerPages, isDesigned,
  SIZES: FEELER_SIZES, ENTRY_OPTIONS: FEELER_ENTRY_OPTIONS, DEFAULT_SETTINGS: DEFAULT_FEELER_SETTINGS,
  COLOR_ROLES: FEELER_COLOR_ROLES, DESIGNED: FEELER_DESIGNED, DESIGNED_LINE_OPACITY: FEELER_DESIGNED_LINE_OPACITY,
};
