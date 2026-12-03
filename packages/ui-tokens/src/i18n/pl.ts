// Teksty interfejsu po polsku — jedno źródło dla web i mobile. EN dojdzie jako en.ts o tym samym kształcie.
// Wstawki: {nazwa}. Liczebniki: obiekt { one, few, many, other } + tp() (np. 1 bieg, 2 biegi, 5 biegów).

import { plCalc } from "./pl-calc";
import { plJournal } from "./pl-journal";
import { plPlan } from "./pl-plan";
import { plPlany } from "./pl-plany";
import { plBieganie } from "./pl-bieganie";
import { plRaces } from "./pl-races";
import { plNutrition } from "./pl-nutrition";
import { plShoes } from "./pl-shoes";
import { plBlog } from "./pl-blog";
import { plBadge } from "./pl-badge";
import { plChanges } from "./pl-changes";
import { plClubs } from "./pl-clubs";
import { plHelp } from "./pl-help";
import { plStarty } from "./pl-starty";
import { plTrasy } from "./pl-trasy";
import { plSettings } from "./pl-settings";
import { plLegal } from "./pl-legal";
import { plAuth } from "./pl-auth";
import { plGoals } from "./pl-goals";
import { plDashboard } from "./pl-dashboard";
import { plAssistant } from "./pl-assistant";
import { plShell } from "./shell";
import { plRecovery } from "./pl-recovery";
import { plTrailGuide } from "./pl-trailguide";
import { plPlansIcs } from "./pl-plans-ics";
import { plRoadmap } from "./pl-roadmap";

export const pl = {
  plans: { zero5k: { ics: plPlansIcs } },
  app: {
    name: "Wydolni",
    tagline: "Spokojny dziennik i plan biegowy — po polsku i za darmo.",
    description: "Polska platforma biegowa: plan pod start, dziennik, kalkulatory, żywienie i buty.",
  },
  pwa: {
    shortcuts: { today: "Dziś", plan: "Plan", workout: "Dodaj trening", walkRun: "Marszobieg" },
    offline: "Brak internetu — pokazujemy ostatnio zapisaną wersję. Dane z tego urządzenia działają normalnie.",
    offlineTitle: "Brak połączenia",
    offlineText: "Tej strony nie ma jeszcze w pamięci telefonu. Otwórz ją raz z internetem, a potem zadziała także bez niego.",
    offlineBack: "Wróć do pulpitu",
    offlineHintsTitle: "Co zwykle działa bez internetu",
    offlineHintsLead: "Strony, które już otwierałeś na tym telefonie, wracają z pamięci. Dane zapisane w aplikacji są na urządzeniu.",
    offlineHints: { calculators: "Kalkulatory", journal: "Dziennik treningów", plan: "Plan" },
    install: {
      title: "Zainstaluj aplikację",
      text: "Wydolni na ekranie głównym otwiera się jak zwykła aplikacja i działa szybciej.",
      button: "Zainstaluj",
      dismiss: "Nie teraz",
      iosIntro: "Na iPhonie i iPadzie dodaj Wydolni do ekranu głównego:",
      iosStep1: "Otwórz menu „Udostępnij” w Safari.",
      iosStep2: "Wybierz „Dodaj do ekranu głównego”.",
    },
  },
  nav: {
    today: "Dziś",
    dashboard: "Pulpit",
    plan: "Plan",
    journal: "Aktywności",
    races: "Starty",
    more: "Więcej",
    nutrition: "Żywienie",
    shoes: "Buty",
    calculators: "Kalkulatory",
    profile: "Profil",
    settings: "Ustawienia",
    goals: "Cele",
    trends: "Trendy",
    catalog: "Katalog jednostek",
    pace: "Tempo",
    blog: "Blog",
    plans: "Plany treningowe",
    goalPlan: "Plan na cel",
    glossary: "Słownik biegacza",
    resultsTable: "Przeliczanie wyników",
    resolution: "Postanowienie noworoczne",
    badge: "Odznaka dla strony",
    home: "Strona główna",
    openApp: "Otwórz panel",
    backToSite: "Wróć na stronę",
    mainMenu: "Menu główne",
    panelMenu: "Menu panelu",
    footerMenu: "Na skróty",
    skipToContent: "Przejdź do treści",
    groupTraining: "Trening",
    groupMove: "Ruch",
    groupHealth: "Zdrowie i cele",
    groupTools: "Narzędzia i konto",
    assistant: "Asystent",
    coach: "Podopieczni",
    groupCoach: "Trener",
    desc: {
      plan: "Plan treningowy pod Twój start",
      journal: "Dziennik treningów i import z pliku",
      races: "Zapisane starty i odliczanie",
      shoes: "Przebiegi butów i kiedy je wymienić",
      nutrition: "Dziennik posiłków i bilans kalorii",
      goals: "Cele i postępy w czasie",
      trends: "Objętość, tempo i forma tydzień po tygodniu",
      calculators: "Tempo, strefy tętna, prognoza wyniku",
      profile: "Twoje dane biegowe i tryb aplikacji",
      settings: "Kopia i usunięcie danych, zgody, wygląd",
      assistant: "Asystent do pytań o trening",
      coach: "Zaproszenia i podopieczni",
    },
  },
  embed: {
    paceTitle: "Kalkulator tempa",
    predictTitle: "Prognoza wyniku",
    fromResult: "Mój wynik z dystansu",
    distance: "Dystans",
    footer: "Policzone w Wydolni",
  },
  site: {
    freeNote: "Wydolni jest darmowe: bez konta i bez reklam.",
    updatedOn: "Zaktualizowano:",
    printFooter: "Wydolni — za darmo, bez konta: {url}",
    meta: {
      title: "Darmowa aplikacja biegowa: plan, dziennik i kalkulatory",
      description:
        "Darmowa aplikacja dla biegaczy: plan pod start, dziennik treningów, kalkulatory tempa, stref tętna i VO2max. Bez reklam i opłat.",
    },
    hero: {
      title: "Biegaj z planem, który rozumiesz.",
      lead: "Wydolni łączy plan pod start, dziennik treningów i kalkulatory w jednym spokojnym miejscu. Bez reklam, bez opłat.",
      primary: "Zobacz kalkulatory",
      secondary: "Otwórz panel",
    },
    resolution: {
      text: "Postanowienie biegowe na nowy rok? Realistyczny plan w 60 sekund.",
      cta: "Zobacz plan",
    },
    january: {
      title: "Na styczeń",
      lead: "Chcesz zacząć biegać od stycznia? Trzy darmowe narzędzia na spokojny start. Informacyjnie — jeśli masz wątpliwości zdrowotne, skonsultuj się z lekarzem.",
      resolution: "Postanowienie noworoczne: plan w 60 sekund",
      challenge: "Wyzwanie miesięczne: cel na styczeń",
      guide: "Jak zacząć biegać: poradnik krok po kroku",
    },
    returning: {
      title: "Witaj z powrotem",
      plan: "Wróć do planu",
      journal: "Wróć do dziennika",
    },
    start: {
      title: "Zacznij tutaj",
      lead: "Nie masz konta i nie musisz go zakładać. Wybierz, od czego chcesz zacząć.",
      runWalk: { title: "Pierwszy trening", lead: "Marszobieg na dziś: gotowy plan 20–40 minut i stoper." },
      pace: { title: "Ile to wyjdzie w tempie?", lead: "Tempo, czas i dystans — policzysz w pół minuty." },
      plan5k: { title: "Od zera do 5 km", lead: "10 tygodni, trzy krótkie treningi w tygodniu: od minuty biegu do 30 minut bez przerwy." },
      predict: { title: "Na co mnie stać?", lead: "Prognoza wyniku na inne dystanse z Twojego rekordu." },
    },
    hubs: {
      title: "Wszystko w jednym miejscu",
      guides: { title: "Poradniki", lead: "Jak zacząć, trenować mądrze i startować — krok po kroku." },
      calculators: { title: "Kalkulatory", lead: "Tempo, strefy, prognoza wyniku — z opisem metody." },
      plans: { title: "Plany", lead: "Gotowe plany pod 5 km, 10 km i dalej." },
      tools: { title: "Narzędzia", lead: "Karta startu, marszobieg, trening grupowy i inne." },
      races: { title: "Starty", lead: "Kalendarz biegów i trasy w Twojej okolicy." },
    },
    pick: {
      title: "Na dziś",
      guide: { title: "Jak zacząć biegać", lead: "Poradnik dla początkujących: pierwsze tygodnie bez kontuzji.", meta: "Poradnik" },
      calc: { title: "Tempo, czas i dystans", lead: "Policz brakującą wartość w pół minuty.", meta: "Kalkulator" },
    },
    sections: {
      calculators: {
        title: "Kalkulatory",
        lead: "Tempo, czas i dystans, prognoza wyniku, strefy tętna, żywienie na start. Każdy kalkulator z opisem metody i źródłami.",
        empty: "Kalkulatorów w tym miejscu jeszcze nie ma.",
      },
      catalog: {
        title: "Katalog jednostek",
        lead: "Uporządkowana biblioteka jednostek treningowych: cel, kiedy stosować, poziomy trudności. Tempa policzysz z własnego profilu.",
        empty: "Katalog jest w przygotowaniu.",
      },
      blog: {
        title: "Blog",
        metaTitle: "Blog biegowy: trening, starty, regeneracja",
        metaDescription:
          "Blog biegowy Wydolni: cotygodniowy przegląd treningu, startów, sprzętu i żywienia. Własne teksty ze źródłami, informacyjnie, bez porad medycznych.",
        lead: "Cotygodniowy przegląd: trening, starty, sprzęt i żywienie — sprawdzone i opisane po ludzku.",
        empty: "Nie ma jeszcze żadnego wpisu.",
      },
    },
    feedback: {
      title: "Współtwórz Wydolni",
      idea: "Zgłoś pomysł",
      bug: "Zgłoś błąd",
      newTab: "(otwiera się w nowej karcie, na GitHubie)",
      reportResult: "Wynik wygląda źle? Zgłoś",
      fixText: "Popraw ten tekst",
      editOnGithub: "Edytuj na GitHubie",
      reportPage: "Zgłoś błąd na tej stronie",
      reportScreen: "Zgłoś błąd na tym ekranie",
      suggestCalc: "Brakuje kalkulatora? Zaproponuj",
      suggestCalcNote: "Zgłoszenie wymaga darmowego konta na GitHubie i jest publiczne — nie wpisuj danych osobowych ani zdrowotnych.",
      warning: "Zgłoszenia są publiczne — nie wpisuj danych osobowych ani zdrowotnych.",
    },
    footer: {
      owner: "mrAPP s.c.",
      note: "Wydolni jest w fazie budowy. Treści nie zastępują porady lekarza ani trenera.",
      copyright: "© Wydolni",
    },
    search: {
      title: "Szukaj na Wydolni",
      lead: "Kalkulatory, narzędzia, poradniki i hasła słownika — wpisz nazwę lub słowo.",
      label: "Czego szukasz?",
      submit: "Szukaj",
      empty: "Nic nie znaleziono. Spróbuj krótszego słowa albo wejdź na listę kalkulatorów.",
      count: { one: "{count} wynik", few: "{count} wyniki", many: "{count} wyników", other: "{count} wyniku" },
      truncated: "Pokazujemy tylko pierwsze wyniki — zawęź zapytanie.",
      kindCalculator: "Kalkulator",
      kindTool: "Narzędzie",
      kindGuide: "Poradnik",
      kindTerm: "Słownik",
      notFoundLabel: "Poszukaj na stronie",
    },
    notFound: {
      title: "Nie ma takiej strony",
      lead: "Adres mógł się zmienić albo zawiera literówkę. Zacznij od strony głównej, kalkulatorów lub katalogu jednostek.",
      home: "Strona główna",
      app: "Otwórz panel",
      plans: "Plany treningowe",
    },
    error: {
      title: "Coś poszło nie tak",
      lead: "Ta strona nie mogła się wyświetlić. Twoje dane są bezpieczne. Spróbuj ponownie albo wróć do panelu.",
      retry: "Spróbuj ponownie",
      home: "Strona główna",
      app: "Wróć do panelu",
    },
  },
  // Akcje w pustych stanach tylko wtedy, gdy prowadzą do czegoś, co już działa (bez martwych przycisków).
  panel: {
    today: {
      title: "Dziś",
      empty: "Nie masz nic zaplanowanego na dziś.",
      action: "Zobacz plan",
    },
    plan: {
      title: "Plan",
      empty: "Plan treningowy pojawi się tu, gdy dodasz start albo pierwszy tydzień.",
    },
    journal: {
      title: "Aktywności",
      empty: "Nie ma tu jeszcze żadnej aktywności. Wczytaj plik z zegarka albo dodaj trening ręcznie.",
    },
    races: {
      title: "Starty",
      empty: "Nie masz zapisanych startów.",
    },
    more: {
      title: "Więcej",
      lead: "Pozostałe moduły i ustawienia konta.",
    },
    nutrition: {
      title: "Żywienie",
      empty: "Tu zapiszesz posiłki i cel dnia dopasowany do treningu.",
    },
    shoes: {
      title: "Buty",
      empty: "Tu dodasz buty i zobaczysz ich przebieg.",
    },
    calculators: {
      title: "Kalkulatory",
      empty: "Tempa z Twoich stref pojawią się tu, gdy kalkulatory będą gotowe.",
      action: "Kalkulatory publiczne",
    },
    profile: {
      title: "Profil",
      empty: "Profil uzupełnisz po zalogowaniu.",
    },
    settings: {
      title: "Ustawienia",
      empty: "Ustawienia pojawią się po zalogowaniu.",
    },
  },
  // Podgląd komponentów (/app/komponenty, ekran „Komponenty” w mobile) — do przeglądów wyglądu, poza menu.
  preview: {
    title: "Komponenty",
    lead: "Podstawowe elementy interfejsu w obu motywach.",
    buttons: "Przyciski",
    primary: "Zapisz",
    secondary: "Anuluj",
    ghost: "Więcej opcji",
    disabled: "Niedostępny",
    fields: "Pola",
    fieldLabel: "Dystans (km)",
    fieldHint: "Np. 10 albo 21,1.",
    fieldErrorLabel: "Czas",
    fieldError: "Wpisz czas w formacie gg:mm:ss.",
    card: "Karta",
    cardText: "Karta to jeden panel na tle strony. W środku nie ma kolejnych kart.",
    empty: "Pusty stan",
  },
  // Obrazy OG/PNG: font next/og nie ma polskich znaków, więc te napisy są celowo ASCII.
  og: {
    alt: "Wydolni: darmowa aplikacja biegowa",
    tagline: "Darmowa aplikacja biegowa",
    annualGoalTitle: "Wydolni | Cel roczny",
    annualGoalFooter: "wydolni.pl | darmowa aplikacja biegowa",
    marathonTitle: "Wydolni | Prognoza maratonu",
    marathonLead: "Orientacyjny czas maratonu",
    predictTitle: "Wydolni | Prognoza wyniku",
    predictFooter: "wydolni.pl | darmowa aplikacja biegowa | orientacyjnie, wzor Riegela",
    paceTitle: "Wydolni | Tempo, czas, dystans",
    paceLead: { pace: "Tempo", time: "Czas", distance: "Dystans" },
    paceFooter: "wydolni.pl | darmowa aplikacja biegowa",
    pacesTitle: "Wydolni | Moje tempa treningowe (tempo 10 km)",
    pacesFooter: "wydolni.pl | darmowa aplikacja biegowa | orientacyjnie, nie plan treningowy",
    pbGapTitle: "Wydolni | Ile do zyciowki",
    pbGapLead: "Do poprawy zyciowki brakuje",
    pbGapFooter: "wydolni.pl | darmowa aplikacja biegowa | orientacyjnie, nie plan treningowy",
    marathonFooter: "wydolni.pl | darmowa aplikacja biegowa | orientacyjnie, wzor Riegela",
  },
  common: {
    newTab: "(otwiera się w nowej karcie)",
    soon: "W przygotowaniu",
    optional: "opcjonalnie",
    required: "wymagane",
    loading: plShell.loading,
    loadError: "Nie udało się wczytać danych.",
    placeholderClock: "9:00",
    placeholderClockPadded: "09:00",
    placeholderTime5k: "25:00",
    placeholderTime10k: "50:00",
    placeholderTimeHm: "1:45:00",
    placeholderTimeMarathon: "4:00:00",
    loadErrorHint: "Dane na tym urządzeniu mogą być chwilowo niedostępne. Spróbuj ponownie.",
    retry: "Spróbuj ponownie",
    backToStart: "Wróć na start",
    screenErrorLead: "Ten ekran nie mógł się wyświetlić. Spróbuj ponownie albo wróć na start.",
    screenNotFoundLead: "Takiego ekranu nie ma w aplikacji. Wróć na start.",
    saveError: "Nie udało się zapisać. Spróbuj ponownie.",
    cancel: "Anuluj",
    remove: "Usuń",
    fixFields: { one: "Popraw {count} pole", few: "Popraw {count} pola", many: "Popraw {count} pól", other: "Popraw {count} pola" },
  },
  units: {
    workouts: { one: "{count} trening", few: "{count} treningi", many: "{count} treningów", other: "{count} treningu" },
    km: "{value} km",
  },
  calc: plCalc,
  trailGuide: plTrailGuide,
  journal: plJournal,
  plan: plPlan,
  plany: plPlany,
  bieganie: plBieganie,
  races: plRaces,
  nutrition: plNutrition,
  shoes: plShoes,
  blog: plBlog,
  badge: plBadge,
  changes: plChanges,
  help: plHelp,
  clubs: plClubs,
  starty: plStarty,
  trasy: plTrasy,
  settings: plSettings,
  legal: plLegal,
  auth: plAuth,
  goals: plGoals,
  dashboard: plDashboard,
  assistant: plAssistant,
  recovery: plRecovery,
  roadmap: plRoadmap,
} as const;
