export type FirstRunChoice = "plan" | "meal" | "workout";

export const FIRST_RUN_DISMISS_KEY = "wydolni.firstRun.dismissed";

export type FirstRunUserType = "runner" | "lifestyle" | "both";

/** Pierwszy ekran bez żadnej wartości: brak planu, aktywności i dzisiejszych posiłków. Pierwsza wartość wyłącza tryb sam. */
export function isFirstRun(
  data: {
    hasUpcomingPlan: boolean;
    activeDates: readonly string[];
    executed: readonly unknown[];
    /** days with a logged meal in the last weeks: a food diary without today's breakfast is not a new account */
    mealDays?: readonly string[];
    hasStrengthPlan?: boolean;
  },
  kcalEatenToday: number,
): boolean {
  return (
    !data.mealDays?.length &&
    !data.hasStrengthPlan &&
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

// ---- first steps (#2315): a short list in the order that gives the user value ----

export type FirstStep = "history" | "meal" | "strengthPlan" | "profile" | "modules" | "goal";

export interface FirstStepsInput {
  running: boolean;
  nutrition: boolean;
  strength: boolean;
  /** any run or workout in the journal */
  hasActivity: boolean;
  /** any meal in the last weeks */
  hasMeal: boolean;
  hasStrengthPlan: boolean;
  /** running: pace or heart-rate zones; otherwise: enough data for a calorie target */
  hasProfile: boolean;
  modulesChosen: boolean;
  /** an active goal, a race, a plan ahead or a coach's session */
  hasGoal: boolean;
}

export interface FirstStepsList {
  steps: { key: FirstStep; done: boolean }[];
  done: number;
  /** first open step; null = everything done, the list hides itself */
  next: FirstStep | null;
}

/** Only steps that fit what the user uses: history and zones for runners, first meal or strength plan for the rest. */
export function firstSteps(i: FirstStepsInput): FirstStepsList {
  const steps: FirstStepsList["steps"] = [];
  if (i.running) steps.push({ key: "history", done: i.hasActivity });
  if (!i.running && i.nutrition) steps.push({ key: "meal", done: i.hasMeal });
  if (!i.running && i.strength) steps.push({ key: "strengthPlan", done: i.hasStrengthPlan });
  if (i.running || i.nutrition) steps.push({ key: "profile", done: i.hasProfile });
  steps.push({ key: "modules", done: i.modulesChosen });
  if (i.running || i.nutrition) steps.push({ key: "goal", done: i.hasGoal });
  return { steps, done: steps.filter((s) => s.done).length, next: steps.find((s) => !s.done)?.key ?? null };
}
