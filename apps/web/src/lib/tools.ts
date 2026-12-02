// Narzędzia /narzedzia/* — jedno źródło dla linków z huba /kalkulatory (każde narzędzie ma link przychodzący).
// Nowe narzędzie dopisz tutaj; test pilnuje, że żaden katalog z app/(public)/narzedzia nie wypadnie.

export interface ToolLink {
  slug: string;
  /** klucz tłumaczenia tytułu i leadu (calc.<key>.title / .lead) */
  key: "paceBand" | "intervalTimes" | "groupSession" | "paceGroups" | "startCard" | "negativeSplit" | "startBag" | "runWalkDay" | "intervalTimer" | "routePacing" | "relay" | "yearCalendar" | "outline" | "resultCompare" | "metronome" | "raceMorning" | "raceWeek" | "spectator";
}

export const TOOLS: readonly ToolLink[] = [
  { slug: "tabliczka-tempa", key: "paceBand" },
  { slug: "czasy-odcinkow", key: "intervalTimes" },
  { slug: "marszobieg", key: "runWalkDay" },
  { slug: "stoper-interwalow", key: "intervalTimer" },
  { slug: "metronom-biegowy", key: "metronome" },
  { slug: "trening-grupowy", key: "groupSession" },
  { slug: "konspekt-zajec", key: "outline" },
  { slug: "grupy-tempa", key: "paceGroups" },
  { slug: "negative-split", key: "negativeSplit" },
  { slug: "kibic-na-trasie", key: "spectator" },
  { slug: "porownanie-wynikow", key: "resultCompare" },
  { slug: "sztafeta", key: "relay" },
  { slug: "tempo-na-trasie", key: "routePacing" },
  { slug: "karta-startu", key: "startCard" },
  { slug: "poranek-startu", key: "raceMorning" },
  { slug: "tydzien-startu", key: "raceWeek" },
  { slug: "torba-startowa", key: "startBag" },
  { slug: "kalendarz-biegowy", key: "yearCalendar" },
];
