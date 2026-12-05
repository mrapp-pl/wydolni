import type { ContentKey } from "@wydolni/ui-tokens/i18n/content";

export type GuideGroupId = "start" | "race" | "training" | "gear" | "conditions" | "routes" | "other";

/** Kolejność działów na stronie /poradniki: od pierwszego kroku do szczegółów. */
export const GUIDE_GROUPS: { id: GuideGroupId; labelKey: ContentKey }[] = [
  { id: "start", labelKey: "guides.hub.groups.start" },
  { id: "race", labelKey: "guides.hub.groups.race" },
  { id: "training", labelKey: "guides.hub.groups.training" },
  { id: "gear", labelKey: "guides.hub.groups.gear" },
  { id: "conditions", labelKey: "guides.hub.groups.conditions" },
  { id: "routes", labelKey: "guides.hub.groups.routes" },
  { id: "other", labelKey: "guides.hub.groups.other" },
];

/**
 * Przypisanie poradników do działów; kolejność w tablicy = kolejność na liście (od najprostszego).
 * Poradnik bez wpisu trafia do „Pozostałe” (nowy poradnik nie znika z huba, a test pilnuje kompletności).
 */
const ORDER: Record<Exclude<GuideGroupId, "other">, string[]> = {
  start: [
    "jak-zaczac-biegac",
    "rodzaje-biegow",
    "bieg-noworoczny",
    "jak-czytac-tempo",
    "dziennik-biegowy",
    "bieganie-do-pracy-poradnik",
    "grupa-biegowa-dla-poczatkujacych",
    "bieganie-z-kims-o-innym-tempie",
    "bieganie-z-psem",
    "jak-sie-zmotywowac-do-biegania",
  ],
  race: [
    "jaki-dystans-na-pierwszy-start",
    "pierwszy-parkrun",
    "pierwszy-start-na-5-km",
    "pierwsze-10-km",
    "pierwszy-polmaraton",
    "pierwszy-maraton",
    "pierwszy-bieg-na-50-km",
    "zapisy-na-bieg-krok-po-kroku",
    "nie-dostalem-numeru",
    "jaki-czas-zadeklarowac-na-starcie",
    "dystanse-biegowe",
    "fale-startowe-na-biegu",
    "kategorie-wiekowe-w-biegach",
    "dojazd-i-nocleg-przed-startem",
    "odbior-pakietu-startowego",
    "co-zabrac-na-zawody-biegowe",
    "zajac-na-zawodach",
    "jak-czytac-wyniki-zawodow",
    "regeneracja-po-zawodach",
  ],
  training: [
    "jak-czytac-plan-treningowy",
    "ile-tygodni-przygotowan",
    "interwaly-biegowe",
    "bieg-tempowy-co-to-jest",
    "fartlek-co-to-jest",
    "jak-biegac-szybciej",
    "jak-oddychac-podczas-biegania",
    "tempo-konwersacyjne-test-mowienia",
    "dlugie-wybieganie",
    "jak-rozlozyc-tempo-na-dystansie",
    "tapering-przed-maratonem",
    "plan-sezonu-biegowego",
    "wzor-riegela",
    "bieganie-pod-gore",
  ],
  gear: ["jak-wybrac-buty-biegowe", "plecak-i-kamizelka-biegowa", "koszt-butow-na-kilometr", "jaki-zegarek-do-biegania", "dlaczego-zegarek-pokazuje-wiecej-km"],
  conditions: ["bieganie-w-upale", "ubior-na-bieganie-zima", "bieganie-w-deszczu", "bieganie-pod-wiatr", "bieganie-po-zmroku", "bieganie-ze-sluchawkami", "bieganie-na-urlopie", "bieganie-rano-czy-wieczorem", "bieganie-po-sniegu-i-lodzie"],
  routes: ["bieganie-na-bieznii", "bieznia-lekkoatletyczna", "jak-zmierzyc-trase-biegowa", "profil-wysokosciowy-trasy", "trasa-biegu-gorskiego"],
};

/** Poradniki w rzędzie „Zacznij tutaj” (ręcznie wybrane, najlepsze pierwsze kroki). */
export const START_HERE_SLUGS = ["jak-zaczac-biegac", "jaki-dystans-na-pierwszy-start", "jak-wybrac-buty-biegowe", "jak-czytac-tempo"] as const;

/** Ile poradników działu widać od razu; reszta jest w rozwijanym bloku (nadal w HTML). */
export const GROUP_VISIBLE = 8;

/** Dzieli poradniki na działy; w każdym zachowuje kolejność z ORDER, a nieprzypisane (nowe) dopisuje na końcu w „Pozostałe”. */
export function groupGuides<T extends { slug: string }>(guides: readonly T[]): { id: GuideGroupId; labelKey: ContentKey; items: T[] }[] {
  const bySlug = new Map(guides.map((g) => [g.slug, g]));
  const used = new Set<string>();
  const result = GUIDE_GROUPS.map(({ id, labelKey }) => {
    const items: T[] = [];
    if (id !== "other") {
      for (const slug of ORDER[id]) {
        const g = bySlug.get(slug);
        if (g && !used.has(slug)) {
          items.push(g);
          used.add(slug);
        }
      }
    }
    return { id, labelKey, items };
  });
  const other = result.find((r) => r.id === "other");
  for (const g of guides) if (!used.has(g.slug)) other?.items.push(g);
  return result.filter((r) => r.items.length > 0);
}
