/** Hash w adresie dziennika, który od razu otwiera formularz ręcznego wpisu (skrót z pulpitu). */
export const ADD_WORKOUT_HASH = "#dodaj";

/** Czy adres (`location.hash`) prosi o otwarcie formularza ręcznego wpisu. */
export function wantsManualForm(hash: string): boolean {
  return hash === ADD_WORKOUT_HASH;
}

/**
 * Czy przycisk „Dodaj ręcznie” ma być w nagłówku strony. Przy pustym dzienniku jedyną akcją jest
 * przycisk w karcie pustego stanu — dwa takie same przyciski na jednym ekranie wyglądają jak błąd.
 */
export function showHeaderManualButton(manualOpen: boolean, rowCount: number | null): boolean {
  return !manualOpen && rowCount !== null && rowCount > 0;
}
