/** Query parameter that links straight to the meal search field (the phone uses the same `?focus=meal`). */
export const MEAL_FOCUS_QUERY = "focus=meal";
export const MEAL_FOCUS_HREF = `/app/zywienie?${MEAL_FOCUS_QUERY}`;

/** True when the nutrition page was opened with `?focus=meal`; any other value is ignored. */
export function wantsMealFocus(focus: string | null | undefined): boolean {
  return focus === "meal";
}
