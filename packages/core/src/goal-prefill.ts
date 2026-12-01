// Wstępne wypełnienie kreatora „Plan na cel” (/plan-na-cel) z adresu — np. z karty startu (#712).
// Czyste funkcje: dane z adresu to dane z zewnątrz, więc wszystko sprawdzamy; zła wartość = brak wypełnienia.

import { GOAL_ICS_MIN_WEEKS } from "./goal-ics";
import { isIsoDate } from "./calendar";

/** Dystanse obsługiwane przez kreator (wartości pól formularza). */
export const GOAL_PREFILL_DISTANCES = ["5", "10", "21.0975"] as const;
export type GoalPrefillDistance = (typeof GOAL_PREFILL_DISTANCES)[number];

export interface GoalPrefill {
  date?: string;
  distance?: GoalPrefillDistance;
}

/** Najdłuższy dystans startu, który kreator obsługuje (5, 10 km albo półmaraton); null, gdy żaden. */
export function goalDistanceForRace(distancesKm: readonly number[]): GoalPrefillDistance | null {
  const supported = GOAL_PREFILL_DISTANCES.filter((v) => distancesKm.some((km) => Math.abs(km - Number(v)) < 0.01));
  return supported.at(-1) ?? null;
}

/** Adres kreatora z datą startu (i dystansem, gdy kreator go zna). `date` musi być istniejącym dniem — inaczej null. */
export function goalPlanHref(date: string, distancesKm: readonly number[] = []): string | null {
  if (!isIsoDate(date)) return null;
  const params = new URLSearchParams({ data: date });
  const distance = goalDistanceForRace(distancesKm);
  if (distance) params.set("dystans", distance);
  return `/plan-na-cel?${params.toString()}`;
}

/** Odczyt `?data=` i `?dystans=`. Data musi istnieć i być co najmniej GOAL_ICS_MIN_WEEKS tygodni po `today` (`YYYY-MM-DD`). */
export function parseGoalPrefill(params: { data?: string | null; dystans?: string | null }, today: string): GoalPrefill {
  const out: GoalPrefill = {};
  const date = params.data ?? "";
  if (isIsoDate(date) && isIsoDate(today)) {
    const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
    if (days >= GOAL_ICS_MIN_WEEKS * 7) out.date = date;
  }
  const distance = GOAL_PREFILL_DISTANCES.find((v) => v === params.dystans);
  if (distance) out.distance = distance;
  return out;
}
