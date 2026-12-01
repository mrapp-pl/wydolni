// „Co dalej po 4 tygodniach?” (#982): 1–3 kroki po ukończonym wyzwaniu, żeby nie odpadać w najczęstszym momencie.
// Czysta funkcja; każda opcja prowadzi do istniejącego narzędzia. Bez danych osobowych, bez porad medycznych.

import { COUCH_CHALLENGE_SESSIONS } from "./couch-challenge";
import { goalPlanHref } from "./goal-ics";

export type AfterChallengeId = "keep-routine" | "first-5k" | "pick-race";

export interface AfterChallengeOption {
  id: AfterChallengeId;
  title: string;
  text: string;
  href: string;
}

/** Od ilu treningów w dzienniku (łącznie) proponujemy też wybór startu. */
export const AFTER_CHALLENGE_RACE_MIN_WORKOUTS = 12;

const KEEP: AfterChallengeOption = {
  id: "keep-routine",
  title: "Utrzymaj 3 treningi w tygodniu",
  text: "Ten sam rytm, spokojne tempo. Plan od zera do 5 km poprowadzi dalej, krok po kroku.",
  href: "/plany/od-zera-do-5-km",
};
const FIRST_5K: AfterChallengeOption = {
  id: "first-5k",
  title: "Pierwsze 5 km bez przerwy",
  text: "Plan na 5 km z datą startu — rozpisany tydzień po tygodniu, do kalendarza.",
  href: goalPlanHref("5k"),
};
const PICK_RACE: AfterChallengeOption = {
  id: "pick-race",
  title: "Wybierz swój pierwszy bieg",
  text: "Data w kalendarzu motywuje: znajdź start blisko siebie.",
  href: "/starty",
};

/**
 * Opcje po wyzwaniu. Przed ukończeniem (odhaczone < 12 treningów) lista jest pusta.
 * Po ukończeniu: zawsze „utrzymaj rytm” i „5 km”; „wybierz bieg” dopiero, gdy w dzienniku jest ≥ 12 treningów
 * (czyli bieganie weszło w nawyk). `workoutsLogged` nieznane lub nieprawidłowe = 0.
 */
export function afterChallengeOptions(input: { doneCount: number; workoutsLogged?: number }): AfterChallengeOption[] {
  const done = Number.isFinite(input.doneCount) ? input.doneCount : 0;
  if (done < COUCH_CHALLENGE_SESSIONS) return [];
  const logged = Number.isFinite(input.workoutsLogged) ? (input.workoutsLogged as number) : 0;
  return logged >= AFTER_CHALLENGE_RACE_MIN_WORKOUTS ? [KEEP, FIRST_5K, PICK_RACE] : [KEEP, FIRST_5K];
}
