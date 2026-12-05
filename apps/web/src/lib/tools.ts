// Narzędzia /narzedzia/* — jedno źródło dla linków z huba /kalkulatory (każde narzędzie ma link przychodzący).
// Nowe narzędzie dopisz tutaj; test pilnuje, że żaden katalog z app/(public)/narzedzia nie wypadnie.

export type ToolMoment = "before" | "during" | "after" | "group";

export interface ToolLink {
  slug: string;
  /** kiedy narzędzie się przydaje — grupowanie na /narzedzia */
  moment: ToolMoment;
  /** klucz tłumaczenia tytułu i leadu (calc.<key>.title / .lead) */
  key: "paceBand" | "intervalTimes" | "groupSession" | "paceGroups" | "startCard" | "negativeSplit" | "startBag" | "runWalkDay" | "intervalTimer" | "routePacing" | "relay" | "yearCalendar" | "outline" | "resultCompare" | "metronome" | "raceMorning" | "raceWeek" | "spectator" | "turnaround" | "eventPlanner" | "daylightTable" | "backyard" | "hybrid" | "pairGap";
}

export const TOOLS: readonly ToolLink[] = [
  { slug: "tabliczka-tempa", moment: "before", key: "paceBand" },
  { slug: "czasy-odcinkow", moment: "during", key: "intervalTimes" },
  { slug: "marszobieg", moment: "during", key: "runWalkDay" },
  { slug: "stoper-interwalow", moment: "during", key: "intervalTimer" },
  { slug: "metronom-biegowy", moment: "during", key: "metronome" },
  { slug: "trening-grupowy", moment: "group", key: "groupSession" },
  { slug: "konspekt-zajec", moment: "group", key: "outline" },
  { slug: "grupy-tempa", moment: "group", key: "paceGroups" },
  { slug: "negative-split", moment: "before", key: "negativeSplit" },
  { slug: "kibic-na-trasie", moment: "group", key: "spectator" },
  { slug: "zawrotka", moment: "before", key: "turnaround" },
  { slug: "planer-wydarzenia", moment: "group", key: "eventPlanner" },
  { slug: "porownanie-wynikow", moment: "after", key: "resultCompare" },
  { slug: "sztafeta", moment: "group", key: "relay" },
  { slug: "tempo-na-trasie", moment: "before", key: "routePacing" },
  { slug: "karta-startu", moment: "before", key: "startCard" },
  { slug: "poranek-startu", moment: "before", key: "raceMorning" },
  { slug: "tydzien-startu", moment: "before", key: "raceWeek" },
  { slug: "torba-startowa", moment: "before", key: "startBag" },
  { slug: "kalendarz-biegowy", moment: "before", key: "yearCalendar" },
  { slug: "swiatlo-dnia", moment: "before", key: "daylightTable" },
  { slug: "bieg-co-godzine", moment: "before", key: "backyard" },
  { slug: "hyrox-planer", moment: "before", key: "hybrid" },
  { slug: "rozny-tempo-razem", moment: "group", key: "pairGap" },
];

/** Kolejność grup na /narzedzia (klucz tłumaczenia: calc.index.toolsGroup.<moment>). */
export const TOOL_MOMENTS: readonly ToolMoment[] = ["before", "during", "after", "group"];

export function toolsByMoment(): { moment: ToolMoment; tools: ToolLink[] }[] {
  return TOOL_MOMENTS.map((moment) => ({ moment, tools: TOOLS.filter((tool) => tool.moment === moment) }));
}

/** First sentence of a tool lead — card text never repeats the "computed on your device" boilerplate (shown once in the hub header). */
export function toolSummary(lead: string): string {
  const match = /^.+?[.!?](?=\s|$)/.exec(lead.trim());
  return (match ? match[0] : lead).trim();
}

/** Tools surfaced as "start here" cards on /narzedzia (order matters). */
export const FEATURED_TOOLS: readonly ToolLink["slug"][] = ["tabliczka-tempa", "karta-startu", "stoper-interwalow", "tempo-na-trasie"];
