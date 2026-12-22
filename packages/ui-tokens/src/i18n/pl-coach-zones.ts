// Wyniki badań i strefy wpisywane przez trenera (`zones_write`): sekcja „Strefy” na karcie podopiecznego i oznaczenie
// takich wersji w historii u sportowca. Zgoda i jej treść: @wydolni/core/coach-invite.

export const plCoachZones = {
  title: "Strefy i wyniki badań",
  note: "Strefy, których aplikacja używa dziś w treningach sportowca.",
  empty: "Sportowiec nie ma jeszcze zapisanych stref.",
  inForce: "Obowiązują od {date}",
  results: "Wyniki",
  lt2Pace: "tempo na LT2 {pace}/km",
  readOnly: "Masz podgląd stref. Wpisywać je możesz, gdy sportowiec włączy to w swoich Ustawieniach, w części „Trener”.",
  history: {
    fromCoach: "od trenera",
    added: "Dodano {date}",
    remove: "Usuń",
    removeLabel: "Usuń wersję od trenera z {date}",
    confirm: "Usunąć wersję od trenera z {date}? Zniknie z historii, a jeśli teraz obowiązuje, wróci poprzednia.",
    removed: "Usunięto wersję od trenera.",
    removeError: "Nie udało się usunąć wersji. Spróbuj ponownie.",
  },
} as const;
