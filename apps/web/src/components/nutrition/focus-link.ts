/** Query parameter that links straight to the meal search field (the phone uses the same `?focus=meal`). */
export const MEAL_FOCUS_QUERY = "focus=meal";
export const MEAL_FOCUS_HREF = `/app/zywienie?${MEAL_FOCUS_QUERY}`;

/** Weight, sleep, resting heart rate and HRV of the day (`WellnessCard`). */
export const WELLNESS_HREF = "/app/zywienie#wellness";

/** True when the nutrition page was opened with `?focus=meal`; any other value is ignored. */
export function wantsMealFocus(focus: string | null | undefined): boolean {
  return focus === "meal";
}
