// Teksty modułu „legal” (Dokumenty, zgody, zastrzeżenia zdrowotne, cookies) (PL).
// `health.*` i `ai.label` to kanoniczne brzmienie z `docs/legal/zastrzezenia-zdrowotne.md` § 11 — zmiana tutaj
// = zmiana dokumentu (test `pl-legal.test.ts` pilnuje zgodności). Treści zgód (`consents.*.text`) są hashowane
// przy zapisie zgody (dowód) — każda zmiana brzmienia to nowa wersja zgody; zmienia ją prawnik razem z Polityką.
export const plLegal = {
  health: {
    general:
      "Wydolni to narzędzie sportowe, a nie porada medyczna. Przed intensywnym treningiem skonsultuj się z lekarzem, zwłaszcza jeśli chorujesz przewlekle, jesteś w ciąży lub przyjmujesz leki.",
    stop: "Ból w klatce piersiowej, kołatanie serca, omdlenie lub silne zawroty głowy? Przerwij wysiłek. W nagłej sytuacji dzwoń 112.",
    recovery:
      "Flagi regeneracji to wskazówki treningowe, nie ocena zdrowia. Aplikacja nie wykrywa chorób ani zaburzeń rytmu serca.",
    nutrition:
      "Cele żywieniowe to szacunki dla zdrowych osób trenujących, a nie dieta lecznicza. Nie zastępują porady lekarza ani dietetyka.",
    minor_reduction: "Cele redukcji masy ciała są dostępne od 18 lat.",
    forecast: "Prognoza to szacunek, a nie gwarancja wyniku.",
    advanced_unit: "Jednostka dla zaawansowanych. Wykonuj ją tylko, jeśli masz doświadczenie i czujesz się dobrze.",
    more: "Zastrzeżenia zdrowotne",
  },
  ai: {
    label: "Tekst przygotowany z pomocą narzędzi AI i zweryfikowany przez redakcję.",
  },
  documents: {
    terms: { title: "Regulamin", lead: "Zasady korzystania z Wydolni: konto, usługi, moderacja, reklamacje." },
    privacy_policy: {
      title: "Polityka prywatności",
      lead: "Jakie dane przetwarzamy, po co, komu je przekazujemy i jakie masz prawa. Także pliki cookies.",
    },
    community_rules: {
      title: "Regulamin społeczności",
      lead: "Co wolno publikować, jak zgłaszać treści, jak moderujemy i jak się odwołać.",
    },
    health_disclaimer: {
      title: "Zastrzeżenia zdrowotne",
      lead: "Czym Wydolni jest, a czym nie jest, i kiedy przerwać trening.",
    },
  },
  page: {
    draftTitle: "Wersja robocza — przed przeglądem prawnika",
    draftBody:
      "Ten dokument to szkic. Jeszcze nie obowiązuje i może się zmienić. Miejsca oznaczone „DO UZUPEŁNIENIA” i „DO DECYZJI” uzupełnimy po przeglądzie prawnika.",
    version: "Wersja {version}",
    versionDraft: "Wersja robocza {version}",
    dated: "z {date}",
    effective: "Obowiązuje od {date}",
    notEffective: "Jeszcze nie obowiązuje",
    hash: "Skrót treści (SHA-256): {hash}",
    toc: "Spis treści",
    other: "Pozostałe dokumenty",
    nav: "Dokumenty",
    backToTop: "Na górę",
  },
  settings: {
    documents: {
      title: "Dokumenty",
      lead: "Regulamin, Polityka prywatności i pozostałe dokumenty Wydolni.",
      draft: "Wersja robocza",
      open: "Otwórz",
    },
    consents: {
      title: "Zgody",
      lead: "Dane o zdrowiu i żywieniu zapisujemy tylko za Twoją osobną zgodą. Możesz ją wycofać tak samo łatwo, jak ją wyrażasz.",
      granted: "Wyrażona {date}",
      withdrawn: "Wycofana {date}",
      never: "Nie wyrażono",
      grant: "Wyrażam zgodę",
      withdraw: "Wycofaj zgodę",
      confirmWithdraw: "Wycofaj",
      cancel: "Anuluj",
      grantedDone: "Zapisano zgodę.",
      withdrawnDone: "Zgoda wycofana. Moduł nie zapisuje już nowych danych.",
      deleted: "Usunięto dane modułu z tego urządzenia.",
      nothingToDelete: "Na tym urządzeniu nie ma danych tego modułu.",
      error: "Nie udało się zapisać. Spróbuj ponownie.",
      exportHint: "Najpierw możesz pobrać kopię w sekcji „Twoje dane”.",
      deleteConfirm: "Usunąć te dane z tego urządzenia? Tego nie da się cofnąć.",
      // Warianty dla zalogowanego: dane leżą na koncie, a wycofanie od razu je usuwa (Polityka prywatności § zgody).
      account: {
        confirmWithdraw: "Wycofaj i usuń dane",
        withdrawnDeleted: "Zgoda wycofana. Dane objęte zgodą usunęliśmy z konta.",
        withdrawnDeleteFailed: "Zgoda wycofana, ale nie udało się usunąć danych z konta. Spróbuj ponownie przyciskiem poniżej.",
        deleted: "Usunięto dane modułu z konta.",
        nothingToDelete: "Na koncie nie ma danych tego modułu.",
        exportHint: "Najpierw możesz pobrać kopię: sekcja Konto → „Pobierz dane konta”.",
        deleteConfirm: "Usunąć te dane z konta? Tego nie da się cofnąć.",
      },
      needsAccount: "Wymaga konta z adresem e-mail.",
      evidence: "Zapisujemy datę, wersję treści zgody i miejsce (strona albo aplikacja), żeby móc wykazać, że zgoda była ważna.",
    },
    cookies: {
      title: "Pliki cookies i pamięć przeglądarki",
      lead: "Nie używamy plików cookies analitycznych ani reklamowych, pikseli śledzących ani narzędzi profilujących.",
      /** Wariant, gdy GA działa (NEXT_PUBLIC_GA_MEASUREMENT_ID na produkcji). */
      leadAnalytics: "Pliki cookies analityczne (Google Analytics) zapisujemy tylko za Twoją zgodą i tylko na stronach publicznych. Nie używamy cookies reklamowych, pikseli śledzących ani narzędzi profilujących.",
      stored: "W tej przeglądarce zapisujemy tylko to, co niezbędne: wybrany motyw, dane zapisane bez konta i — po zalogowaniu — plik cookie sesji logowania.",
      analytics: "Statystyki odwiedzin",
      analyticsLead: "Statystyki odwiedzin (Google Analytics) pomagają nam ulepszać stronę. Działają tylko za Twoją zgodą, tylko na stronach publicznych — nigdy w panelu. Wyłączenie usuwa ich pliki cookies z tej przeglądarki.",
      analyticsOn: "Włączone {date}",
      analyticsOff: "Wyłączone",
      allow: "Zezwól",
      deny: "Wyłącz",
      policy: "Szczegóły w Polityce prywatności",
    },
  },
  consents: {
    health_data: {
      name: "Zgoda zdrowotna",
      covers: "Waga, sen, tętno spoczynkowe, HRV, gotowość, samopoczucie i flagi regeneracji.",
      text: "Wyrażam zgodę na przetwarzanie moich Danych o zdrowiu (tętno, HRV, tętno spoczynkowe, sen, gotowość, waga, samopoczucie, notatki o kontuzjach, flagi regeneracji) w celu prowadzenia dziennika i analiz treningowych w Wydolni (art. 9 ust. 2 lit. a RODO). Mogę ją wycofać w każdej chwili w Ustawieniach.",
      withdrawEffect:
        "Po wycofaniu moduł wagi i regeneracji przestaje zapisywać nowe dane. Wpisy, które już masz, zostają na tym urządzeniu, dopóki ich nie usuniesz.",
      withdrawEffectAccount:
        "Po wycofaniu usuniemy z Twojego konta wpisy wagi i regeneracji oraz cele wagi, kroków i snu, a moduł przestanie zapisywać nowe dane. Tego nie da się cofnąć.",
      deleteAction: "Usuń wpisy wagi i regeneracji",
    },
    nutrition_data: {
      name: "Zgoda żywieniowa",
      covers: "Posiłki, produkty, przepisy, kalorie, makroskładniki i cele żywieniowe.",
      text: "Wyrażam zgodę na przetwarzanie moich Danych żywieniowych (posiłki, produkty, przepisy, kalorie, makroskładniki, cele żywieniowe) w celu prowadzenia dziennika żywienia w Wydolni (art. 9 ust. 2 lit. a RODO). Mogę ją wycofać w każdej chwili w Ustawieniach.",
      withdrawEffect:
        "Po wycofaniu dziennik żywienia przestaje zapisywać nowe dane. Posiłki, produkty i cele, które już masz, zostają na tym urządzeniu, dopóki ich nie usuniesz.",
      withdrawEffectAccount:
        "Po wycofaniu usuniemy z Twojego konta posiłki, produkty, przepisy oraz ustawienia i cele żywieniowe, a dziennik żywienia przestanie zapisywać nowe dane. Tego nie da się cofnąć.",
      deleteAction: "Usuń dane żywienia",
    },
    marketing_email: {
      name: "Nowości e-mailem",
      covers: "Informacje o nowych funkcjach Wydolni. Domyślnie wyłączone.",
      text: "Chcę otrzymywać e-mailem informacje o nowościach w Wydolni. Mogę zrezygnować w każdej chwili.",
      withdrawEffect: "Po wycofaniu nie wyślemy Ci więcej wiadomości o nowościach.",
      deleteAction: "",
    },
    ai_features: {
      name: "Funkcje AI",
      covers: "Asystent i posiłek z opisu lub zdjęcia. Dane z pytania idą do Anthropic (USA). Nigdy dane ze Stravy.",
      text: "Wyrażam zgodę na przekazywanie danych potrzebnych do odpowiedzi — w tym moich Danych o zdrowiu i Danych żywieniowych, jeśli je zapisuję, treści pytań, zdjęć posiłków i danych z kart podopiecznych — firmie Anthropic (USA), dostawcy modelu AI, w celu korzystania z funkcji AI w Wydolni (art. 9 ust. 2 lit. a RODO). Wiem, że dane są przekazywane poza EOG na podstawie standardowych klauzul umownych. Mogę ją wycofać w każdej chwili w Ustawieniach.",
      withdrawEffect: "Po wycofaniu asystent i posiłek z opisu lub zdjęcia przestaną działać i nic więcej nie wyślemy do AI. Zapisane rozmowy zostają, dopóki ich nie usuniesz.",
      deleteAction: "",
    },
  },
  gate: {
    health_data: {
      title: "Waga i regeneracja to Dane o zdrowiu",
    },
    nutrition_data: {
      title: "Dziennik żywienia to Dane o zdrowiu",
    },
    ai_features: {
      title: "Funkcje AI wymagają osobnej zgody",
      lead: "Żeby odpowiedzieć, asystent wysyła treść pytania i potrzebne dane firmie Anthropic (USA), która dostarcza model AI. Anthropic nie uczy modeli na tych danych i usuwa je po najwyżej 30 dniach. Dane ze Stravy nigdy nie trafiają do AI. Bez zgody pozostałe funkcje Wydolni działają normalnie.",
      enable: "Włącz funkcje AI",
    },
    lead: "Żeby je zapisywać, potrzebujemy Twojej osobnej zgody (art. 9 RODO). Bez niej pozostałe funkcje Wydolni działają normalnie, a zgodę możesz w każdej chwili wycofać w Ustawieniach.",
    local: "Działasz bez konta: dane zostają tylko na tym urządzeniu.",
    account: "Jesteś zalogowany: zgodę zapisujemy na Twoim koncie, a dane modułu trafiają na konto.",
    enable: "Włącz moduł",
    more: "Co obejmuje zgoda i gdzie są dane",
    checkRequired: "Zaznacz pole zgody, żeby włączyć moduł.",
    withdrawn: "Zgoda została wycofana, więc moduł nie zapisuje danych.",
    policy: "Polityka prywatności",
    /** Zaproszenie zamiast kart zdrowotnych tam, gdzie nie ma miejsca na pełną bramkę (np. „Dziś”). */
    invite: {
      health_data: {
        title: "Waga, samopoczucie i cele zdrowotne",
        text: "Pokażemy je tutaj, gdy włączysz moduł wagi i regeneracji. Wymaga osobnej zgody na Dane o zdrowiu.",
        action: "Włącz w Celach",
      },
      nutrition_data: {
        title: "Bilans kalorii",
        text: "Pokażemy go tutaj, gdy włączysz dziennik żywienia. Wymaga osobnej zgody na Dane o zdrowiu.",
        action: "Włącz w Żywieniu",
      },
    },
    healthGoalsHidden: "Cele kroków i snu pojawią się po włączeniu modułu wagi i regeneracji (zgoda powyżej).",
  },
  screen: {
    title: "Dokumenty i zgody",
    lead: "Dokumenty otwierają się w przeglądarce. Zgody zapisujemy na Twoim koncie, a bez konta — na tym telefonie.",
    openError: "Nie udało się otworzyć dokumentu. Sprawdź połączenie z internetem.",
  },
  cookieBanner: {
    title: "Statystyki odwiedzin",
    body: "Za Twoją zgodą liczymy w Google Analytics odwiedziny stron publicznych — nigdy w panelu i nigdy z danymi o zdrowiu. Bez zgody nic nie zbieramy. Zdanie zmienisz w stopce: „Ustawienia cookies”.",
    accept: "Akceptuję statystyki",
    reject: "Tylko niezbędne",
    policy: "Polityka prywatności",
    close: "Zamknij bez zmian",
    statusOn: "Teraz: statystyki włączone.",
    statusOff: "Teraz: tylko niezbędne.",
    settings: "Ustawienia cookies",
  },
} as const;
