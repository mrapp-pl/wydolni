export type FirstRunChoice = "plan" | "meal" | "workout";

export const FIRST_RUN_DISMISS_KEY = "wydolni.firstRun.dismissed";

export type FirstRunUserType = "runner" | "lifestyle" | "both";

/** Pierwszy ekran bez żadnej wartości: brak planu, aktywności i dzisiejszych posiłków. Pierwsza wartość wyłącza tryb sam. */
export function isFirstRun(
  data: { hasUpcomingPlan: boolean; activeDates: readonly string[]; executed: readonly unknown[] },
  kcalEatenToday: number,
): boolean {
  return (
    !data.hasUpcomingPlan &&
    data.activeDates.length === 0 &&
    data.executed.length === 0 &&
    kcalEatenToday <= 0
  );
}

/** Opcje pierwszego kroku wg trybu z profilu; kolejność = rekomendacja (biegacz: plan; lifestyle: posiłek). */
export function firstRunChoices(
  userType: FirstRunUserType,
): FirstRunChoice[] {
  if (userType === "runner") return ["plan", "workout"];
  if (userType === "lifestyle") return ["meal", "workout"];
  return ["plan", "meal", "workout"];
}
