// Stan „Postanowienia biegowego” w adresie URL: ?km=10&cel=10k&do=2027-04-24
// (km = średnio km tygodniowo dziś, cel = ResolutionGoal, do = termin YYYY-MM-DD).
// Parametry to dane z zewnątrz: zła lub obca wartość zastępowana domyślną, więc obcy link nigdy nie psuje widoku.

import { addDays, isIsoDate, nextMonday } from "./calendar";
import { RESOLUTION_GOALS, RESOLUTION_MAX_KM, RESOLUTION_MAX_WEEKS, type ResolutionGoal } from "./resolution-plan";

export interface ResolutionState {
  weeklyKm: number;
  goal: ResolutionGoal;
  deadline: string;
}

export const RESOLUTION_GOAL_IDS = Object.keys(RESOLUTION_GOALS) as ResolutionGoal[];

/** Domyślny stan: 10 km tygodniowo, cel „10 km”, termin ok. 5 miesięcy od dziś (w poniedziałek). */
export function defaultResolutionState(today: string): ResolutionState {
  return { weeklyKm: 10, goal: "10k", deadline: addDays(nextMonday(today), 7 * 21) };
}

export function parseResolutionState(params: { get(name: string): string | null }, today: string): ResolutionState {
  const d = defaultResolutionState(today);
  const kmRaw = params.get("km");
  const km = kmRaw !== null && /^\d{1,3}(\.\d)?$/.test(kmRaw) ? Number(kmRaw) : null;
  const goalRaw = params.get("cel");
  const goal = RESOLUTION_GOAL_IDS.find((g) => g === goalRaw) ?? d.goal;
  const dueRaw = params.get("do");
  const deadline = dueRaw !== null && isIsoDate(dueRaw) && dueRaw > today && dueRaw <= addDays(today, RESOLUTION_MAX_WEEKS * 7 + 6) ? dueRaw : d.deadline;
  return { weeklyKm: km !== null && km <= RESOLUTION_MAX_KM ? km : d.weeklyKm, goal, deadline };
}

/** Zapis stanu do adresu: "?km=…&cel=…&do=…". */
export function serializeResolutionState(state: ResolutionState): string {
  return `?${new URLSearchParams({ km: String(state.weeklyKm), cel: state.goal, do: state.deadline }).toString()}`;
}
