// Teksty strony „Pomóż w 10 minut” (/pomoz).
export const plHelp = {
  name: "Pomóż w 10 minut",
  title: "Pomóż w 10 minut i współtwórz Wydolni",
  lead: "Wydolni jest darmowe i rośnie dzięki biegaczom. Nie musisz znać się na kodzie — wybierz jedną z czterech ścieżek. Zgłoszenia przyjmujemy na GitHubie, więc potrzebne jest darmowe konto GitHub.",
  description: "Cztery sposoby pomocy bez programowania: zgłoś błąd, sprawdź tekst, podpowiedz pomysł albo zagłosuj na cudze. Wydolni jest darmowe.",
  paths: {
    bug: {
      title: "Zgłoś błąd",
      text: "Coś nie działa albo wynik kalkulatora wygląda źle? Opisz, co kliknąłeś i czego się spodziewałeś.",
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
    vote: {
      title: "Zagłosuj na pomysły innych",
      text: "Przejrzyj otwarte pomysły i kliknij 👍 pod tymi, na których Ci zależy. Pozwala nam to wybierać to, co ważne dla biegaczy.",
      link: "Zobacz otwarte pomysły",
    },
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
