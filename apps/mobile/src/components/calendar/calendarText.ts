// Spoken and written lines of one calendar day on the phone; the logic is shared with the web calendar (core/calendar-text, #1867).

import { type CalendarTextEnv, cellLabel as sharedCellLabel, dayLines as sharedDayLines, weekRow as sharedWeekRow, weekRowLabel as sharedWeekRowLabel } from "@wydolni/core/calendar-text";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { type MessageKey, t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";

const env: CalendarTextEnv = { t: (key, params) => t(key as MessageKey, params), fmt };

/** One spoken label per cell: date, kcal vs target, status, training, weight and sleep marks. */
export const cellLabel = (c: NutritionCalendarCell, health: boolean): string => sharedCellLabel(env, c, health);

/** Text lines of one day (week row and day sheet). */
export const dayLines = (c: NutritionCalendarCell, health: boolean): string[] => sharedDayLines(env, c, health);

/** Spoken label of a day in the week list: the cell label and the planned session. */
export const weekRowLabel = (c: NutritionCalendarCell, health: boolean): string => sharedWeekRowLabel(env, c, health);

/** The short lines of a day in the week list. */
export const weekRow = (c: NutritionCalendarCell, health: boolean, today: string) => sharedWeekRow(env, c, health, today);
