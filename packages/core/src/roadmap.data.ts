// Pozycje mapy rozwoju. Bez terminów i numerów zgłoszeń; jedno zdanie skutku dla użytkownika.
import type { RoadmapItem } from "./roadmap";

export const ROADMAP: readonly RoadmapItem[] = [
  { id: "kalkulatory-i-narzedzia", status: "done", title: "Kalkulatory i narzędzia biegowe", summary: "Tempo, czasy, strefy, prognozy, stoper marszobiegu i karta startu — za darmo i bez konta." },
  { id: "lista-zmian", status: "done", title: "Lista zmian „Co weszło od was”", summary: "Stałe miejsce, gdzie widać, co trafiło do aplikacji i skąd wzięły się zmiany." },
  { id: "katalog-startow", status: "doing", title: "Katalog startów biegowych", summary: "Lista największych startów w Polsce z linkiem do zapisów, ze źródłem i datą sprawdzenia.", issue: 166 },
  { id: "glosowanie-nad-pomyslami", status: "planned", title: "Głosowanie nad pomysłami", summary: "Zalogowani użytkownicy wskażą, co ma być zrobione najpierw — jeden głos na osobę.", issue: 74 },
  { id: "plan-na-cel", status: "done", title: "Plan na cel", summary: "Plan treningowy ułożony pod wybrany dystans i wynik, do zapisania w kalendarzu." },
  { id: "trasy-od-biegaczy", status: "idea", title: "Trasy od biegaczy", summary: "Otwarty katalog sprawdzonych tras, dodawanych przez biegaczy z poszanowaniem prywatności.", issue: 346 },
];
