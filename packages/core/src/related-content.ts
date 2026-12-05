// "See also" mapping: from a distance, a calculator id or a guide slug to a few guides and glossary terms.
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
const TRAINING: readonly RelatedRef[] = [guide("interwaly-biegowe"), guide("bieg-tempowy-co-to-jest"), term("dlugie-wybieganie")];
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
  taper: [guide("tapering-przed-maratonem"), guide("regeneracja-po-zawodach"), guide("pierwszy-maraton")],
  trainingPaces: TRAINING,
  progression: TRAINING,
  weeklyVolume: TRAINING,
  intensitySplit: [guide("jak-biegac-szybciej"), guide("jak-wolno-biegac"), term("tempo-rozmowne")],
  tempoSession: [guide("bieg-tempowy-co-to-jest"), guide("jak-biegac-szybciej"), term("bieg-tempowy")],
  intervalSession: [guide("interwaly-biegowe"), guide("fartlek-co-to-jest"), term("interwaly")],
  beepTest: [guide("proba-czasowa-5-km"), term("beep-test"), term("cooper-test")],
  cooper: [guide("proba-czasowa-5-km"), term("cooper-test"), term("time-trial-proba-czasowa")],
  fitnessIndex: [guide("proba-czasowa-5-km"), term("time-trial-proba-czasowa")],
  trackLaps: [guide("bieznia-lekkoatletyczna"), guide("gdzie-biegac-nawierzchnie"), guide("jak-zmierzyc-trase-biegowa")],
  treadmill: [guide("bieganie-na-bieznii"), term("bieznia-mechaniczna-nachylenie-1")],
  slopePace: HILLS,
  routeGrade: HILLS,
  kmEffort: [guide("trasa-biegu-gorskiego"), guide("pierwszy-bieg-na-50-km"), term("km-effort")],
  cutoff: [guide("trasa-biegu-gorskiego"), guide("pierwszy-bieg-na-50-km"), term("km-effort")],
  aidSplits: [guide("trasa-biegu-gorskiego"), guide("pierwszy-bieg-na-50-km"), term("km-effort")],
  runWalkPace: [guide("pierwszy-bieg-na-50-km"), term("marszobieg")],
  verticalSpeed: TRAIL,
  netTime: [guide("jak-czytac-wyniki-zawodow"), guide("jaki-czas-zadeklarowac-na-starcie"), term("czas-netto-i-brutto")],
  outfit: [guide("ubior-na-bieganie-zima"), guide("bieganie-po-zmroku"), guide("bieganie-pod-wiatr")],
  daylight: [guide("bieganie-po-zmroku")],
};

/** Related content for a calculator id (registry `id`); empty when nothing fits. */
export function relatedForCalculator(id: string): readonly RelatedRef[] {
  return BY_CALCULATOR[id] ?? [];
}

const BY_GUIDE: Readonly<Record<string, readonly RelatedRef[]>> = {
  "jak-czytac-wyniki-zawodow": [guide("kategorie-wiekowe-w-biegach"), term("dnf"), term("klasyfikacja-open")],
  "zapisy-na-bieg-krok-po-kroku": [guide("fale-startowe-na-biegu"), guide("kategorie-wiekowe-w-biegach"), guide("nie-dostalem-numeru")],
  "fale-startowe-na-biegu": [guide("zapisy-na-bieg-krok-po-kroku"), guide("odbior-pakietu-startowego"), term("fala-startowa")],
  "proba-czasowa-5-km": [guide("rozgrzewka-przed-biegiem"), guide("wzor-riegela"), term("time-trial-proba-czasowa")],
  "bieg-tempowy-co-to-jest": [guide("jak-wolno-biegac"), guide("jak-oddychac-podczas-biegania"), term("bieg-tempowy")],
  "fartlek-co-to-jest": [guide("interwaly-biegowe"), guide("rozgrzewka-przed-biegiem"), term("fartlek")],
  "jak-biegac-szybciej": [guide("jak-wolno-biegac"), guide("dlugie-wybieganie"), guide("fartlek-co-to-jest")],
  "pierwszy-bieg-na-50-km": [guide("pierwszy-maraton"), guide("trasa-biegu-gorskiego"), term("ultramaraton")],
  "jak-oddychac-podczas-biegania": [guide("jak-wolno-biegac"), guide("tempo-konwersacyjne-test-mowienia"), term("tempo-rozmowne")],
  "jak-wolno-biegac": [guide("jak-zaczac-biegac"), guide("jak-czytac-plan-treningowy"), guide("dlugie-wybieganie")],
  "gdzie-biegac-nawierzchnie": [guide("bieganie-na-bieznii"), guide("bieznia-lekkoatletyczna"), guide("trasa-biegu-gorskiego")],
  "zajac-na-zawodach": [guide("jak-czytac-opaske-tempa"), guide("sztafeta-jak-zorganizowac"), term("pacemaker")],
  "odbior-pakietu-startowego": [guide("co-zabrac-na-zawody-biegowe"), guide("dojazd-i-nocleg-przed-startem"), guide("nie-dostalem-numeru")],
  "dystanse-biegowe": [guide("rodzaje-biegow"), guide("jaki-dystans-na-pierwszy-start"), term("maraton")],
  "sztafeta-jak-zorganizowac": [guide("jak-rozlozyc-tempo-na-dystansie"), guide("jaki-dystans-na-pierwszy-start"), term("sztafeta")],
  "pierwszy-polmaraton": [term("polmaraton"), term("negative-split"), guide("dystanse-biegowe")],
  "bieganie-do-pracy-poradnik": [guide("bieganie-w-deszczu"), guide("bieganie-na-urlopie"), term("pace-tempo")],
  "tapering-przed-maratonem": [term("taper"), term("ladowanie-weglowodanow"), guide("plan-sezonu-biegowego")],
  "dziennik-biegowy": [guide("jak-czytac-tempo"), guide("koszt-butow-na-kilometr"), guide("jak-wolno-biegac")],
  "pierwsze-10-km": [term("rozgrzewka"), term("rozbieganie"), term("tempo-rozmowne")],
  "pierwszy-start-na-5-km": [guide("jaki-dystans-na-pierwszy-start"), guide("pierwszy-parkrun"), term("rozgrzewka")],
  "jak-rozlozyc-tempo-na-dystansie": [guide("jak-czytac-opaske-tempa"), term("split-podzial-dystansu"), term("opaska-tempa")],
  "jak-czytac-opaske-tempa": [guide("zajac-na-zawodach"), term("opaska-tempa"), guide("sztafeta-jak-zorganizowac")],
  "bieganie-w-upale": [term("tempo-rozmowne"), term("pace-tempo"), guide("bieganie-rano-czy-wieczorem")],
  "pierwszy-maraton": [guide("ile-tygodni-przygotowan"), guide("regeneracja-po-zawodach"), guide("jak-wybrac-buty-biegowe")],
  "dojazd-i-nocleg-przed-startem": [guide("co-zabrac-na-zawody-biegowe"), term("depozyt-przechowalnia"), term("biuro-zawodow")],
  "jak-czytac-plan-treningowy": [guide("dziennik-biegowy"), guide("ile-tygodni-przygotowan"), term("rozbieganie")],
  "nie-dostalem-numeru": [guide("odbior-pakietu-startowego"), term("numer-startowy"), term("pakiet-startowy")],
  "dlaczego-zegarek-pokazuje-wiecej-km": [term("tempo-srednie-i-chwilowe"), term("trasa-petlowa"), guide("jaki-zegarek-do-biegania")],
  "bieznia-lekkoatletyczna": [term("trasa-petlowa"), guide("dystanse-biegowe"), term("bieznia-lekkoatletyczna")],
  "jaki-dystans-na-pierwszy-start": [guide("zapisy-na-bieg-krok-po-kroku"), guide("dystanse-biegowe"), term("fala-startowa")],
  "bieganie-pod-gore": [guide("trasa-biegu-gorskiego"), guide("profil-wysokosciowy-trasy"), guide("bieganie-pod-wiatr")],
  "bieganie-pod-wiatr": [guide("jak-czytac-tempo"), guide("bieganie-w-upale"), guide("bieganie-w-deszczu")],
  "bieganie-po-zmroku": [guide("ubior-na-bieganie-zima"), guide("bieganie-ze-sluchawkami"), guide("bieganie-rano-czy-wieczorem")],
  "ile-tygodni-przygotowan": [guide("pierwsze-10-km"), guide("jak-czytac-plan-treningowy"), guide("plan-sezonu-biegowego")],
  "jak-wybrac-buty-biegowe": [guide("koszt-butow-na-kilometr"), guide("plecak-i-kamizelka-biegowa"), term("drop-buta")],
  "bieganie-z-psem": [guide("ubior-na-bieganie-zima"), guide("etykieta-biegacza"), guide("gdzie-biegac-nawierzchnie")],
  "bieganie-po-sniegu-i-lodzie": [guide("ubior-na-bieganie-zima"), guide("bieganie-po-zmroku"), guide("bieganie-w-deszczu")],
  "jak-sie-zmotywowac-do-biegania": [guide("jak-zaczac-biegac"), guide("jak-wolno-biegac"), guide("ile-razy-w-tygodniu-biegac")],
  "bieganie-rano-czy-wieczorem": [guide("bieganie-w-upale"), guide("bieganie-po-zmroku"), guide("bieganie-ze-sluchawkami")],
  "pierwszy-parkrun": [guide("etykieta-biegacza"), guide("bieganie-z-psem"), guide("rodzaje-biegow")],
  "plecak-i-kamizelka-biegowa": [guide("jak-wybrac-buty-biegowe"), guide("trasa-biegu-gorskiego"), guide("co-zabrac-na-zawody-biegowe")],
  "rodzaje-biegow": [guide("dystanse-biegowe"), guide("pierwszy-parkrun"), guide("trasa-biegu-gorskiego")],
  "bieganie-na-urlopie": [guide("jak-zmierzyc-trase-biegowa"), guide("bieganie-po-zmroku"), guide("bieganie-do-pracy-poradnik")],
  "bieganie-ze-sluchawkami": [guide("bieganie-po-zmroku"), guide("etykieta-biegacza"), term("kadencja")],
  "bieganie-w-deszczu": [guide("ubior-na-bieganie-zima"), guide("bieganie-po-sniegu-i-lodzie"), guide("bieganie-do-pracy-poradnik")],
  "co-zabrac-na-zawody-biegowe": [guide("dojazd-i-nocleg-przed-startem"), guide("plecak-i-kamizelka-biegowa"), term("pakiet-startowy")],
  "etykieta-biegacza": [guide("jak-wybrac-klub-biegowy"), guide("bieganie-z-psem"), guide("bieganie-ze-sluchawkami")],
  "plan-sezonu-biegowego": [guide("tapering-przed-maratonem"), guide("regeneracja-po-zawodach"), guide("ile-tygodni-przygotowan")],
  "tempo-konwersacyjne-test-mowienia": [guide("jak-wolno-biegac"), guide("jak-biegac-szybciej"), term("tempo-rozmowne")],
  "jak-wybrac-klub-biegowy": [guide("grupa-biegowa-dla-poczatkujacych"), guide("bieganie-z-kims-o-innym-tempie"), guide("pierwszy-parkrun")],
  "jak-zmierzyc-trase-biegowa": [guide("dlaczego-zegarek-pokazuje-wiecej-km"), guide("bieganie-na-urlopie"), term("atest-trasy")],
  "rozgrzewka-przed-biegiem": [term("rozgrzewka"), term("przebiezki"), term("cwiczenia-techniki-biegu")],
  "bieg-noworoczny": [guide("ubior-na-bieganie-zima"), guide("jak-zaczac-biegac"), guide("jak-sie-zmotywowac-do-biegania")],
  "bieganie-na-bieznii": [guide("bieznia-lekkoatletyczna"), guide("bieganie-na-urlopie"), term("bieznia-mechaniczna-nachylenie-1")],
  "bieganie-z-kims-o-innym-tempie": [guide("grupa-biegowa-dla-poczatkujacych"), guide("tempo-konwersacyjne-test-mowienia"), guide("etykieta-biegacza")],
  "dlugie-wybieganie": [guide("bieganie-z-kims-o-innym-tempie"), guide("ile-razy-w-tygodniu-biegac"), guide("bieganie-w-upale")],
  "grupa-biegowa-dla-poczatkujacych": [guide("jak-wybrac-klub-biegowy"), guide("bieganie-z-kims-o-innym-tempie"), term("marszobieg")],
  "ile-razy-w-tygodniu-biegac": [guide("jak-oddychac-podczas-biegania"), guide("jak-sie-zmotywowac-do-biegania"), guide("dziennik-biegowy")],
  "interwaly-biegowe": [guide("rozgrzewka-przed-biegiem"), guide("fartlek-co-to-jest"), term("interwaly")],
  "jak-czytac-tempo": [guide("jak-rozlozyc-tempo-na-dystansie"), guide("jaki-zegarek-do-biegania"), term("tempo-srednie-i-chwilowe")],
  "jak-zaczac-biegac": [guide("ile-razy-w-tygodniu-biegac"), guide("grupa-biegowa-dla-poczatkujacych"), guide("bieg-noworoczny")],
  "jaki-czas-zadeklarowac-na-starcie": [guide("wzor-riegela"), guide("fale-startowe-na-biegu"), guide("zajac-na-zawodach")],
  "jaki-zegarek-do-biegania": [guide("dlaczego-zegarek-pokazuje-wiecej-km"), term("pulsometr"), term("tempo-srednie-i-chwilowe")],
  "kategorie-wiekowe-w-biegach": [guide("jak-czytac-wyniki-zawodow"), term("kategoria-wiekowa"), term("klasyfikacja-open")],
  "koszt-butow-na-kilometr": [guide("jak-wybrac-buty-biegowe"), term("drop-buta"), term("kilometraz-tygodniowy")],
  "profil-wysokosciowy-trasy": [guide("bieganie-pod-gore"), guide("jak-zmierzyc-trase-biegowa"), term("d-przewyzszenie")],
  "regeneracja-po-zawodach": [guide("tapering-przed-maratonem"), term("schlodzenie"), guide("plan-sezonu-biegowego")],
  "trasa-biegu-gorskiego": [guide("profil-wysokosciowy-trasy"), guide("plecak-i-kamizelka-biegowa"), term("km-effort")],
  "ubior-na-bieganie-zima": [guide("bieganie-po-sniegu-i-lodzie"), guide("bieg-noworoczny"), guide("bieganie-do-pracy-poradnik")],
  "wzor-riegela": [guide("jaki-czas-zadeklarowac-na-starcie"), guide("pierwszy-maraton"), term("prognoza-wyniku-riegel")],
};

/** Glossary terms for a guide slug (`/poradniki/<slug>`); empty when the guide has no mapping. */
export function relatedForGuide(slug: string): readonly RelatedRef[] {
  return BY_GUIDE[slug] ?? [];
}

/** Every reference used by the mappings, for the test that checks the targets exist. */
export function allRelatedRefs(): readonly RelatedRef[] {
  return [...SHORT, ...TEN_K, ...HALF, ...MARATHON, ...Object.values(BY_CALCULATOR).flat(), ...Object.values(BY_GUIDE).flat()];
}

/** How many "See also" mappings (calculators and guides) point at a guide; the guides hub adds one more link. */
export function guideInboundCount(slug: string): number {
  return allRelatedRefs().filter((r) => r.kind === "guide" && r.slug === slug).length;
}
