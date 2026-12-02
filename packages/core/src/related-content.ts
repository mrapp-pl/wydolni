// "See also" mapping: from a distance or a calculator id to a few guides and glossary terms.
// Pure data + lookups; the web layer turns a reference into a link and a label, and a test checks that every target exists.

export type RelatedRef = { kind: "guide" | "glossary"; slug: string };

const guide = (slug: string): RelatedRef => ({ kind: "guide", slug });
const term = (slug: string): RelatedRef => ({ kind: "glossary", slug });

/** Max links in one "See also" block. */
export const RELATED_MAX = 3;

const SHORT: readonly RelatedRef[] = [guide("pierwszy-start-na-5-km"), guide("jak-czytac-tempo"), term("negative-split")];
const TEN_K: readonly RelatedRef[] = [guide("pierwsze-10-km"), guide("jak-czytac-tempo"), term("negative-split")];
const HALF: readonly RelatedRef[] = [guide("pierwszy-polmaraton"), guide("wzor-riegela"), term("negative-split")];
const MARATHON: readonly RelatedRef[] = [guide("tapering-przed-maratonem"), guide("wzor-riegela"), term("sciana-maratonska")];

/** Related content for a distance in km: up to 8 km, up to 12 km (10 km), up to 30 km (half marathon and longer runs), marathon and above. */
export function relatedForDistanceKm(distanceKm: number): readonly RelatedRef[] {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return [];
  if (distanceKm <= 8) return SHORT;
  if (distanceKm <= 12) return TEN_K;
  if (distanceKm <= 30) return HALF;
  return MARATHON;
}

const PACE: readonly RelatedRef[] = [guide("jak-czytac-tempo"), term("pace-tempo")];
const RIEGEL: readonly RelatedRef[] = [guide("wzor-riegela"), guide("pierwszy-polmaraton"), term("prognoza-wyniku-riegel")];
const TRAINING: readonly RelatedRef[] = [guide("interwaly-biegowe"), term("bieg-tempowy"), term("dlugie-wybieganie")];
const HILLS: readonly RelatedRef[] = [guide("bieganie-pod-gore"), term("nachylenie"), term("zbieg")];
const TRAIL: readonly RelatedRef[] = [guide("trasa-biegu-gorskiego"), term("km-effort"), term("d-przewyzszenie")];

const BY_CALCULATOR: Readonly<Record<string, readonly RelatedRef[]>> = {
  pace: PACE,
  fivePace: PACE,
  tenPace: PACE,
  halfPace: PACE,
  marathonPace: PACE,
  fifteenPace: PACE,
  twentyPace: PACE,
  thirtyPace: PACE,
  shortPace: PACE,
  speed: PACE,
  watchPace: [guide("dlaczego-zegarek-pokazuje-wiecej-km"), guide("jak-czytac-tempo"), term("pace-tempo")],
  fiveTarget: SHORT,
  tenTarget: TEN_K,
  halfTarget: HALF,
  marathonTarget: MARATHON,
  predict: RIEGEL,
  marathon: RIEGEL,
  taper: [guide("tapering-przed-maratonem"), guide("regeneracja-po-zawodach")],
  trainingPaces: TRAINING,
  progression: TRAINING,
  weeklyVolume: TRAINING,
  intensitySplit: TRAINING,
  intervalSession: [guide("interwaly-biegowe"), term("interwaly")],
  trackLaps: [guide("bieznia-lekkoatletyczna"), term("bieznia-lekkoatletyczna")],
  treadmill: [guide("bieganie-na-bieznii"), term("bieznia-mechaniczna-nachylenie-1")],
  slopePace: HILLS,
  routeGrade: HILLS,
  kmEffort: TRAIL,
  cutoff: TRAIL,
  aidSplits: TRAIL,
  verticalSpeed: TRAIL,
  netTime: [guide("jak-czytac-wyniki-zawodow"), term("czas-netto-i-brutto")],
  outfit: [guide("ubior-na-bieganie-zima"), guide("bieganie-po-zmroku")],
  daylight: [guide("bieganie-po-zmroku")],
};

/** Related content for a calculator id (registry `id`); empty when nothing fits. */
export function relatedForCalculator(id: string): readonly RelatedRef[] {
  return BY_CALCULATOR[id] ?? [];
}

/** Every reference used by the mappings, for the test that checks the targets exist. */
export function allRelatedRefs(): readonly RelatedRef[] {
  return [...SHORT, ...TEN_K, ...HALF, ...MARATHON, ...Object.values(BY_CALCULATOR).flat()];
}
