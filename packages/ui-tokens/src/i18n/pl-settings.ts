// Teksty modułu „settings” (Ustawienia: Twoje dane, Wygląd) (PL). Osobny plik, żeby równoległe sesje nie edytowały jednego pliku.
export const plSettings = {
  lead: "Konto, dane, zgody i wygląd aplikacji.",
  data: {
    title: "Twoje dane",
    localWeb:
      "Działasz bez konta: wszystko, co zapisujesz, leży tylko w tej przeglądarce na tym urządzeniu. Nie wysyłamy tych danych na serwer. Wyczyszczenie danych przeglądarki też je usunie.",
    localMobile:
      "Działasz bez konta: wszystko, co zapisujesz, leży tylko w pamięci tego telefonu. Nie wysyłamy tych danych na serwer. Odinstalowanie aplikacji też je usunie.",
    // Po zalogowaniu ta sekcja dotyczy tylko resztek w urządzeniu (sprzed logowania albo czekających na zgodę).
    titleAccount: "Dane w tym urządzeniu",
    localAccount:
      "Twoje dane są na koncie (sekcja Konto: pobranie i usunięcie konta). Tutaj widzisz tylko to, co zostało w tym urządzeniu bez konta — np. sprzed zalogowania albo wpisy czekające na zgodę.",
    summary: "Zapisane na tym urządzeniu",
    summaryEmpty: "Na tym urządzeniu nie ma żadnych zapisanych danych.",
    modules: {
      journal: "Dziennik",
      plan: "Plan",
      races: "Starty",
      profile: "Profil i strefy",
      nutrition: "Żywienie",
      shoes: "Buty",
      wellness: "Waga i regeneracja",
      goals: "Cele i nawyki",
      assistant: "Asystent i podopieczni",
    },
    records: { one: "{count} wpis", few: "{count} wpisy", many: "{count} wpisów", other: "{count} wpisu" },
    export: {
      title: "Pobierz kopię",
      lead: "Plik JSON ze wszystkimi Twoimi danymi z tego urządzenia — możesz go zachować albo przenieść do innej usługi.",
      action: "Pobierz moje dane (JSON)",
      shareAction: "Zapisz lub udostępnij plik (JSON)",
      done: "Gotowe: zapisano plik {file}.",
      shareTitle: "Kopia danych Wydolni",
      error: "Nie udało się przygotować pliku. Spróbuj ponownie.",
      shareUnavailable: "Na tym urządzeniu nie można udostępnić pliku.",
    },
    delete: {
      title: "Usuń dane",
      lead: "Usuwa z tego urządzenia wszystkie dane Wydolni: dziennik, plan, starty, profil, żywienie, buty i ustawienia. Tego nie da się cofnąć — najpierw pobierz kopię.",
      action: "Usuń wszystkie dane z tego urządzenia",
      confirmLabel: "Aby potwierdzić, wpisz USUŃ",
      confirmWord: "USUŃ",
      confirmAction: "Usuń na zawsze",
      cancel: "Anuluj",
      confirmError: "Wpisz dokładnie słowo USUŃ.",
      alertTitle: "Usunąć wszystkie dane?",
      alertBody: "Dziennik, plan, starty, profil, żywienie, buty i ustawienia znikną z tego telefonu. Tego nie da się cofnąć.",
      alertExportFirst: "Najpierw pobierz kopię",
      done: "Usunięto wszystkie dane z tego urządzenia.",
      error: "Nie udało się usunąć danych. Spróbuj ponownie.",
    },
  },
  theme: {
    title: "Wygląd",
    lead: "Motyw zapisuje się w tej przeglądarce.",
    label: "Motyw",
    system: "Systemowy",
    light: "Jasny",
    dark: "Ciemny",
  },
} as const;
