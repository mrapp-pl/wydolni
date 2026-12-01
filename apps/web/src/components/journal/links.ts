/** Hash w adresie dziennika, który od razu otwiera formularz ręcznego wpisu (skrót z pulpitu). */
export const ADD_WORKOUT_HASH = "#dodaj";

/** Czy adres (`location.hash`) prosi o otwarcie formularza ręcznego wpisu. */
export function wantsManualForm(hash: string): boolean {
  return hash === ADD_WORKOUT_HASH;
}
