import { linkedDay } from "@wydolni/core/calendar";

/** Query parameter that links straight to the meal search field (the phone uses the same `?focus=meal`). */
export const MEAL_FOCUS_QUERY = "focus=meal";
const NUTRITION_PATH = "/app/zywienie";
export const MEAL_FOCUS_HREF = `${NUTRITION_PATH}?${MEAL_FOCUS_QUERY}`;

/**
 * Address of the nutrition day after picking `day`. The address is the only place that keeps the day, so every link and
 * shortcut used on the screen stays on it. Today has no parameter (the screen then follows midnight); the hash and
 * `focus` are dropped, because they belonged to the day that was open before.
 */
export function nutritionDayHref(day: string | null, today: string | null): string {
  return day === null || day === today ? NUTRITION_PATH : `${NUTRITION_PATH}?day=${day}`;
}

/** The link that opens the add-meal form, for the day in `search` (`?day=…`) or for today when there is none the screen can open. */
export function mealFocusHref(search: string): string {
  const day = linkedDay(new URLSearchParams(search).get("day"));
  return day === null ? MEAL_FOCUS_HREF : `${NUTRITION_PATH}?day=${day}&${MEAL_FOCUS_QUERY}`;
}

/** „Dane do wyliczeń” (sex, year of birth, height, weight), before they are filled in. */
export const FOOD_DATA_HREF = "/app/zywienie#dane-do-wyliczen";

/** Weight, sleep, resting heart rate and HRV of the day (`WellnessCard`). */
export const WELLNESS_HREF = "/app/zywienie#wellness";

/** True when the nutrition page was opened with `?focus=meal`; any other value is ignored. */
export function wantsMealFocus(focus: string | null | undefined): boolean {
  return focus === "meal";
}
