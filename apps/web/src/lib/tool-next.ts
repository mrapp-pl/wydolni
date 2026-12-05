// „Co dalej?” na stronach /narzedzia/*: 2–3 powiązane linki na narzędzie (jedno źródło, test pilnuje istniejących adresów).
// Narzędzie bez wpisu dostaje DEFAULT_NEXT, więc nowa strona nigdy nie kończy się „na ślepo”.

export type NextId =
  | "plan"
  | "predict"
  | "glossary"
  | "calculators"
  | "clubs"
  | "paceTables"
  | "startRunning"
  | "firstRace"
  | "nextPace"
  | "intervals"
  | "pacePlan";

export const NEXT_LINKS: Record<NextId, string> = {
  plan: "/plan-na-cel",
  predict: "/kalkulatory/prognoza-wyniku",
  glossary: "/slownik",
  calculators: "/kalkulatory",
  clubs: "/dla-klubow",
  paceTables: "/tabela-tempa/10-km",
  startRunning: "/poradniki/jak-zaczac-biegac",
  firstRace: "/poradniki/pierwszy-start-na-5-km",
  nextPace: "/kalkulatory/tempo-czas-dystans",
  intervals: "/poradniki/interwaly-biegowe",
  pacePlan: "/tempo",
};

export const DEFAULT_NEXT: readonly NextId[] = ["plan", "calculators", "glossary"];

/** slug narzędzia → kolejne kroki (2–3). */
export const TOOL_NEXT: Record<string, readonly NextId[]> = {
  "tabliczka-tempa": ["predict", "paceTables", "plan"],
  "czasy-odcinkow": ["nextPace", "intervals", "glossary"],
  marszobieg: ["startRunning", "plan", "calculators"],
  "stoper-interwalow": ["intervals", "plan", "glossary"],
  "metronom-biegowy": ["nextPace", "intervals", "glossary"],
  "trening-grupowy": ["clubs", "paceTables", "glossary"],
  "konspekt-zajec": ["clubs", "startRunning", "glossary"],
  "grupy-tempa": ["clubs", "paceTables", "nextPace"],
  "negative-split": ["predict", "pacePlan", "glossary"],
  sztafeta: ["nextPace", "clubs", "calculators"],
  "tempo-na-trasie": ["pacePlan", "predict", "glossary"],
  "karta-startu": ["pacePlan", "firstRace", "glossary"],
  "torba-startowa": ["firstRace", "plan", "glossary"],
  "kalendarz-biegowy": ["plan", "predict", "calculators"],
  "porownanie-wynikow": ["predict", "paceTables", "glossary"],
  zawrotka: ["pacePlan", "predict", "calculators"],
  "planer-wydarzenia": ["pacePlan", "calculators", "clubs"],
  "kibic-na-trasie": ["firstRace", "pacePlan", "calculators"],
  "poranek-startu": ["firstRace", "pacePlan", "glossary"],
  "tydzien-startu": ["firstRace", "pacePlan", "glossary"],
  "swiatlo-dnia": ["calculators", "plan", "glossary"],
  "hyrox-planer": ["pacePlan", "nextPace", "glossary"],
  "bieg-co-godzine": ["nextPace", "calculators", "glossary"],
  "rozny-tempo-razem": ["clubs", "paceTables", "nextPace"],
};

/** Kroki dla ścieżki /narzedzia/<slug>; null dla samego /narzedzia (indeks ma własną listę). */
export function nextStepsFor(pathname: string): { id: NextId; href: string }[] | null {
  const m = /^\/narzedzia\/([^/]+)\/?$/.exec(pathname);
  if (!m) return null;
  const ids = TOOL_NEXT[m[1]!] ?? DEFAULT_NEXT;
  return ids.map((id) => ({ id, href: NEXT_LINKS[id] }));
}
