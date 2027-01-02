// Spoken and written lines of one calendar day on the phone; the logic is shared with the web calendar (core/calendar-text, #1867).

import { type CalendarTextEnv, cellLabel as sharedCellLabel, dayLines as sharedDayLines, weekRow as sharedWeekRow, weekRowLabel as sharedWeekRowLabel } from "@wydolni/core/calendar-text";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { type MessageKey, t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";

/** `food: false` = no nutrition consent: nothing about meals is written or spoken. */
const envFor = (food: boolean): CalendarTextEnv => ({ t: (key, params) => t(key as MessageKey, params), fmt, food });

/** One spoken label per cell: date, kcal vs target, status, training, weight and sleep marks. */
export const cellLabel = (c: NutritionCalendarCell, health: boolean, food: boolean): string => sharedCellLabel(envFor(food), c, health);

/** Text lines of one day (week row and day sheet). */
export const dayLines = (c: NutritionCalendarCell, health: boolean, food: boolean): string[] => sharedDayLines(envFor(food), c, health);

/** Spoken label of a day in the week list: the cell label and the planned session. */
export const weekRowLabel = (c: NutritionCalendarCell, health: boolean, food: boolean): string => sharedWeekRowLabel(envFor(food), c, health);

/** The short lines of a day in the week list. */
export const weekRow = (c: NutritionCalendarCell, health: boolean, today: string, food: boolean) => sharedWeekRow(envFor(food), c, health, today);
