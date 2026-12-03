// Teksty strony „Pomóż w 10 minut” (/pomoz).
export const plHelp = {
  name: "Pomóż w 10 minut",
  title: "Pomóż w 10 minut i współtwórz Wydolni",
  lead: "Wydolni jest darmowe i rośnie dzięki biegaczom. Nie musisz znać się na kodzie — wybierz jedną z sześciu ścieżek. Zgłoszenia przyjmujemy na GitHubie, więc potrzebne jest darmowe konto GitHub.",
  description: "Sześć sposobów pomocy bez programowania: zgłoś błąd, sprawdź tekst, podpowiedz pomysł lub kalkulator, dodaj start albo zagłosuj. Wydolni jest darmowe.",
  paths: {
    bug: {
      title: "Zgłoś błąd",
      text: "Coś nie działa albo wynik kalkulatora wygląda źle? Opisz, co zostało kliknięte i czego się spodziewano.",
      link: "Zgłoś błąd",
    },
    text: {
      title: "Sprawdź tekst poradnika",
      text: "Literówka, niejasne zdanie albo coś, co Twoim zdaniem jest nieprecyzyjne? Wskaż stronę i fragment.",
      link: "Zgłoś uwagę do tekstu",
    },
    idea: {
      title: "Podpowiedz pomysł",
      text: "Czego brakuje Ci w bieganiu z Wydolni? Opisz sytuację, a nie rozwiązanie — resztą zajmiemy się razem.",
      link: "Zgłoś pomysł",
    },
    calc: {
      title: "Podpowiedz kalkulator",
      text: "Brakuje Ci narzędzia, które coś przelicza? Napisz, co chcesz policzyć i jakie dane masz pod ręką.",
      link: "Zgłoś pomysł na kalkulator",
    },
    race: {
      title: "Dodaj start biegowy",
      text: "Znasz zawody, których nie ma w katalogu startów? Podaj nazwę, termin i adres strony organizatora — tylko publiczne informacje.",
      link: "Dodaj start do katalogu",
    },
    vote: {
      title: "Zagłosuj na pomysły innych",
      text: "Przejrzyj otwarte pomysły i kliknij 👍 pod tymi, na których Ci zależy. Pozwala nam to wybierać to, co ważne dla biegaczy.",
      link: "Zobacz otwarte pomysły",
    },
  },
  pr: {
    title: "Chcesz sam poprawić? Wystarczy mały pull request",
    lead: "Większość treści to zwykłe dane w repozytorium, więc drobną zmianę możesz zaproponować sam. Instrukcja (po angielsku) opisuje, który plik edytować i który test sprawdzi zmianę. Potrzebne jest darmowe konto GitHub.",
    rows: {
      glossary: { title: "Hasło słownika", text: "Dodaj lub popraw definicję własnymi słowami, bez porad zdrowotnych." },
      race: { title: "Start w katalogu", text: "Jeden plik z danymi zawodów i adresem strony organizatora." },
      tempo: { title: "Cel na stronie /tempo", text: "Nowy czas docelowy na dystansie, z krótkim opisem po polsku." },
      paceTable: { title: "Dystans w tabeli tempa", text: "Dodaj dystans, którego brakuje w tabeli, razem z opisem." },
      guide: { title: "Poradnik", text: "Skopiuj najbliższy poradnik i dopisz własny temat z testem." },
    },
    guideLink: "Instrukcja: jak dodać treść przez pull request",
    fileLink: "Plik do edycji",
  },
  missing: {
    title: "Czego jeszcze brakuje",
    lead: "Tych miast nie ma jeszcze w serwisie. Wybierz jedno i dodaj plik z własnym opisem — nie trzeba programować, wystarczy konto GitHub.",
    item: "Dodaj stronę: {name}",
    recipe: "Instrukcja: jak napisać stronę miasta",
  },
  newTab: "(otwiera się w nowej karcie, na GitHubie)",
  badgeLink: "Masz własną stronę? Dodaj odznakę „Wydolni”",
  privacy:
    "Zgłoszenia i głosy są publiczne i podpisane Twoim kontem GitHub. Nie wpisuj danych osobowych ani zdrowotnych (tętno, waga, sen, e-mail, telefon).",
  shipped: {
    title: "Wdrożone z waszych pomysłów",
    all: "Zobacz wszystkie zmiany",
  },
  footerLink: "Pomóż w 10 minut",
} as const;
