// Wyniki badań i strefy wpisywane przez trenera (`zones_write`): sekcja „Strefy” na karcie podopiecznego i oznaczenie
// takich wersji w historii u sportowca. Zgoda i jej treść: @wydolni/core/coach-invite.

export const plCoachZones = {
  title: "Strefy i wyniki badań",
  note: "Strefy, których aplikacja używa dziś w treningach sportowca.",
  empty: "Sportowiec nie ma jeszcze zapisanych stref.",
  inForce: "Obowiązują od {date}",
  noPaces: "Bez temp: sportowiec nie wpisał wyniku bazowego (np. startu na 10 km).",
  lt2Pace: "tempo na LT2 {pace}/km",
  readOnly: "Masz podgląd stref. Wpisywać je możesz, gdy sportowiec włączy to w swoich Ustawieniach, w części „Trener”.",
  form: {
    title: "Dodaj wyniki badania i strefy",
    lead: "Zapis tworzy nową wersję na koncie sportowca. Zapisanych wersji nie zmienisz ani nie usuniesz — pomyłkę poprawisz, dodając kolejną. Wynik bazowy i tempa sportowca zostają bez zmian.",
    hrmaxHint: "Najwyższe tętno z badania albo z maksymalnego wysiłku (ud./min).",
    lthrHint: "Tętno progowe z testu 30 min lub z zegarka sportowca.",
    save: "Dodaj wersję",
    saved: "Dodano nową wersję. Sportowiec zobaczy ją w swoim profilu z oznaczeniem „od trenera”.",
    check: "Popraw zaznaczone pola.",
    empty: "Wpisz co najmniej jeden wynik.",
    same: "Nic się nie zmieniło względem obowiązującej wersji. Popraw wynik albo datę badania.",
    date: "Data badania nie może być z przyszłości ani sprzed 2000 roku.",
    changed: "Strefy sportowca zmieniły się, odkąd otwarto ten formularz. Niżej jest już aktualna historia: sprawdź wartości i zapisz jeszcze raz.",
    noAccess: "Nie masz już zgody na wpisywanie stref. Sportowiec mógł ją wyłączyć w Ustawieniach.",
    failed: "Nie udało się zapisać. Spróbuj ponownie.",
  },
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
