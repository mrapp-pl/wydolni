import { isIsoDate } from "@wydolni/core/calendar";

/** Hash w adresie dziennika, który od razu otwiera formularz ręcznego wpisu (skrót z pulpitu). */
export const ADD_WORKOUT_HASH = "#dodaj";

/** Link to the manual form with the date filled in (`/app/dziennik#dodaj=2026-12-01`), used by the calendar day sheet. */
export const addWorkoutHref = (day: string) => `/app/dziennik${ADD_WORKOUT_HASH}=${day}`;

/** The day carried by `addWorkoutHref`, or null when the hash has none. */
export function manualFormDay(hash: string): string | null {
  const day = hash.startsWith(`${ADD_WORKOUT_HASH}=`) ? hash.slice(ADD_WORKOUT_HASH.length + 1) : "";
  return isIsoDate(day) ? day : null;
}

/** Czy adres (`location.hash`) prosi o otwarcie formularza ręcznego wpisu. */
export function wantsManualForm(hash: string): boolean {
  return hash === ADD_WORKOUT_HASH || manualFormDay(hash) !== null;
}

/**
 * Czy przycisk „Dodaj ręcznie” ma być w nagłówku strony. Przy pustym dzienniku jedyną akcją jest
 * przycisk w karcie pustego stanu — dwa takie same przyciski na jednym ekranie wyglądają jak błąd.
 */
export function showHeaderManualButton(manualOpen: boolean, rowCount: number | null): boolean {
  return !manualOpen && rowCount !== null && rowCount > 0;
}
