import { backCoverPage, coverPage, dividerPage } from "./book/coverDivider";
import { cardSheet } from "./book/cardSheet";
import { guidedPage } from "./book/guidedPage";
import { weeklyPlanMwgSpread } from "./book/weeklyPlanMwgSpread";
import { meetingWithGodSpread, weeklyPlanSpread } from "./book/weeklyPlanSpread";
import { weeklyDeskPad } from "./deskpad/weeklyDeskPad";
import { linedJournal, notesPage } from "./journal/linedJournal";
import { groceryNotepad } from "./notepad/groceryNotepad";
import { checklistNotepad } from "./notepad/checklistNotepad";
import { YEARLY_LAYOUTS } from "./planner/yearlyCalendar";
import { todoNotepad } from "./notepad/todoNotepad";
import { dailyPlanner, dailyPlannerSheet } from "./planner/dailyConfigurable";
import { luxuryDailyExecution } from "./planner/dailyPlanner";
import { monthlyCalendar } from "./planner/monthlyCalendar";
import { weeklySpread } from "./planner/weeklySpread";
import { blankPage } from "./shared/blankPage";
import type { LayoutDefinition } from "./shared/types";
import { coloringLettering } from "./book/coloringLettering";
import { memorialPage } from "./book/memorialPage";
import { memorialBookPage } from "./book/memorialBookPage";
import { devotionalMommy } from "./book/devotionalMommy";
import { STATIONERY_LAYOUTS } from "./stationery/stationeryLayout";

/**
 * Layout registry. Milestone 1 ships the five geometry-proving layouts plus
 * the shared notes page (used as spread filler). The full template library
 * is Phase 6 — added only after these validate.
 */
export const LAYOUTS: LayoutDefinition[] = [coverPage, dividerPage, todoNotepad, groceryNotepad, linedJournal, notesPage, blankPage, monthlyCalendar, weeklySpread, weeklyDeskPad, guidedPage, weeklyPlanMwgSpread, dailyPlanner, luxuryDailyExecution, dailyPlannerSheet, weeklyPlanSpread, meetingWithGodSpread, backCoverPage, ...STATIONERY_LAYOUTS, cardSheet, checklistNotepad, ...YEARLY_LAYOUTS, coloringLettering, devotionalMommy, memorialPage, memorialBookPage];

export const FILLER_LAYOUT_ID = notesPage.id;
/** Filler layout when the planner's filler kind is "blank". */
export const BLANK_FILLER_LAYOUT_ID = blankPage.id;

export function getLayout(id: string): LayoutDefinition {
  const l = LAYOUTS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown layout: ${id}`);
  return l;
}
