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
  taper: [guide("tapering-przed-maratonem"), guide("regeneracja-po-zawodach")],
  trainingPaces: TRAINING,
  progression: TRAINING,
  weeklyVolume: TRAINING,
  intensitySplit: TRAINING,
  tempoSession: [guide("bieg-tempowy-co-to-jest"), guide("interwaly-biegowe"), term("bieg-tempowy")],
  intervalSession: [guide("interwaly-biegowe"), term("interwaly")],
  cooper: [guide("proba-czasowa-5-km"), term("cooper-test"), term("time-trial-proba-czasowa")],
  fitnessIndex: [guide("proba-czasowa-5-km"), term("time-trial-proba-czasowa")],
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

const BY_GUIDE: Readonly<Record<string, readonly RelatedRef[]>> = {
  "jak-czytac-wyniki-zawodow": [term("dnf"), term("klasyfikacja-open"), term("pomiar-czasu-chipem")],
  "zapisy-na-bieg-krok-po-kroku": [term("numer-startowy"), term("pakiet-startowy"), term("kategoria-wiekowa")],
  "fale-startowe-na-biegu": [term("fala-startowa"), term("czas-netto-i-brutto"), term("numer-startowy")],
  "proba-czasowa-5-km": [guide("rozgrzewka-przed-biegiem"), guide("wzor-riegela"), term("time-trial-proba-czasowa")],
  "bieg-tempowy-co-to-jest": [guide("jak-wolno-biegac"), guide("interwaly-biegowe"), term("bieg-tempowy")],
  "jak-wolno-biegac": [guide("jak-zaczac-biegac"), guide("jak-czytac-plan-treningowy"), term("tempo-rozmowne")],
  "gdzie-biegac-nawierzchnie": [guide("bieganie-na-bieznii"), guide("bieznia-lekkoatletyczna"), guide("trasa-biegu-gorskiego")],
  "zajac-na-zawodach": [term("pacemaker"), term("negative-split"), term("tempo-docelowe-goal-pace")],
  "odbior-pakietu-startowego": [term("pakiet-startowy"), term("numer-startowy"), term("biuro-zawodow")],
  "sztafeta-jak-zorganizowac": [term("sztafeta"), term("tempo-docelowe-goal-pace")],
  "pierwszy-polmaraton": [term("polmaraton"), term("negative-split"), term("tempo-docelowe-goal-pace")],
  "bieganie-do-pracy-poradnik": [term("pace-tempo"), term("tempo-rozmowne")],
  "tapering-przed-maratonem": [term("taper"), term("ladowanie-weglowodanow"), term("sciana-maratonska")],
  "dziennik-biegowy": [guide("jak-czytac-tempo"), term("pb-rekord-zyciowy"), term("rozbieganie")],
  "pierwsze-10-km": [term("rozgrzewka"), term("rozbieganie"), term("tempo-rozmowne")],
  "pierwszy-start-na-5-km": [term("rozgrzewka"), term("fala-startowa"), term("pb-rekord-zyciowy")],
  "jak-rozlozyc-tempo-na-dystansie": [term("split-podzial-dystansu"), term("opaska-tempa"), term("pacemaker")],
  "jak-czytac-opaske-tempa": [term("opaska-tempa"), term("negative-split"), term("split-podzial-dystansu")],
  "bieganie-w-upale": [term("tempo-rozmowne"), term("pace-tempo"), term("tempo-wyscigowe")],
  "pierwszy-maraton": [term("maraton"), term("taper"), term("sciana-maratonska")],
  "dojazd-i-nocleg-przed-startem": [term("depozyt-przechowalnia"), term("biuro-zawodow"), term("pakiet-startowy")],
  "jak-czytac-plan-treningowy": [term("rozbieganie"), term("tempo-progowe"), term("dlugie-wybieganie")],
  "nie-dostalem-numeru": [term("numer-startowy"), term("pakiet-startowy"), term("biuro-zawodow")],
  "dlaczego-zegarek-pokazuje-wiecej-km": [term("tempo-srednie-i-chwilowe"), term("trasa-petlowa"), guide("jaki-zegarek-do-biegania")],
  "bieznia-lekkoatletyczna": [term("trasa-petlowa"), term("nawrot-zawracanie"), term("bieznia-lekkoatletyczna")],
  "jaki-dystans-na-pierwszy-start": [term("strefa-startowa-boks"), term("fala-startowa"), term("bieg-z-przeszkodami-ocr")],
  "bieganie-pod-gore": [guide("trasa-biegu-gorskiego"), guide("profil-wysokosciowy-trasy"), term("nachylenie")],
  "bieganie-pod-wiatr": [guide("jak-czytac-tempo"), term("pace-tempo"), term("tempo-wyscigowe")],
  "bieganie-po-zmroku": [guide("ubior-na-bieganie-zima"), term("tempo-rozmowne"), term("rozbieganie")],
  "ile-tygodni-przygotowan": [guide("pierwsze-10-km"), guide("pierwszy-polmaraton"), term("kilometraz-tygodniowy")],
  "jak-wybrac-buty-biegowe": [term("drop-buta"), term("kadencja"), term("rozbieganie")],
  "bieganie-z-psem": [guide("ubior-na-bieganie-zima"), term("tempo-rozmowne"), guide("etykieta-biegacza")],
  "pierwszy-parkrun": [term("parkrun"), term("pb-rekord-zyciowy"), guide("etykieta-biegacza")],
  "bieganie-w-deszczu": [guide("ubior-na-bieganie-zima"), guide("bieganie-po-zmroku"), term("tempo-rozmowne")],
  "co-zabrac-na-zawody-biegowe": [term("pakiet-startowy"), term("depozyt-przechowalnia"), term("biuro-zawodow")],
  "etykieta-biegacza": [guide("jak-wybrac-klub-biegowy"), guide("bieganie-z-psem"), term("parkrun")],
  "jak-wybrac-klub-biegowy": [guide("grupa-biegowa-dla-poczatkujacych"), guide("bieganie-z-kims-o-innym-tempie"), term("parkrun")],
  "jak-zmierzyc-trase-biegowa": [guide("dlaczego-zegarek-pokazuje-wiecej-km"), guide("profil-wysokosciowy-trasy"), term("atest-trasy")],
  "rozgrzewka-przed-biegiem": [term("rozgrzewka"), term("przebiezki"), term("cwiczenia-techniki-biegu")],
  "bieg-noworoczny": [guide("ubior-na-bieganie-zima"), guide("jak-zaczac-biegac"), term("rozgrzewka")],
  "bieganie-na-bieznii": [guide("bieznia-lekkoatletyczna"), term("bieznia-mechaniczna-nachylenie-1"), term("tempo-rozmowne")],
  "bieganie-z-kims-o-innym-tempie": [guide("grupa-biegowa-dla-poczatkujacych"), term("tempo-rozmowne"), guide("etykieta-biegacza")],
  "dlugie-wybieganie": [guide("bieganie-z-kims-o-innym-tempie"), guide("ile-razy-w-tygodniu-biegac"), term("tempo-rozmowne")],
  "grupa-biegowa-dla-poczatkujacych": [guide("jak-wybrac-klub-biegowy"), guide("bieganie-z-kims-o-innym-tempie"), term("marszobieg")],
  "ile-razy-w-tygodniu-biegac": [guide("jak-zaczac-biegac"), term("kilometraz-tygodniowy"), term("rozbieganie")],
  "interwaly-biegowe": [guide("rozgrzewka-przed-biegiem"), term("interwaly"), term("przerwa-miedzy-powtorzeniami")],
  "jak-czytac-tempo": [guide("jak-rozlozyc-tempo-na-dystansie"), guide("jaki-zegarek-do-biegania"), term("tempo-srednie-i-chwilowe")],
  "jak-zaczac-biegac": [guide("ile-razy-w-tygodniu-biegac"), guide("grupa-biegowa-dla-poczatkujacych"), guide("bieg-noworoczny")],
  "jaki-czas-zadeklarowac-na-starcie": [guide("wzor-riegela"), term("fala-startowa"), term("strefa-startowa-boks")],
  "jaki-zegarek-do-biegania": [guide("dlaczego-zegarek-pokazuje-wiecej-km"), term("pulsometr"), term("tempo-srednie-i-chwilowe")],
  "kategorie-wiekowe-w-biegach": [guide("jak-czytac-wyniki-zawodow"), term("kategoria-wiekowa"), term("klasyfikacja-open")],
  "koszt-butow-na-kilometr": [guide("jak-wybrac-buty-biegowe"), term("drop-buta"), term("kilometraz-tygodniowy")],
  "profil-wysokosciowy-trasy": [guide("bieganie-pod-gore"), term("d-przewyzszenie"), term("nachylenie")],
  "regeneracja-po-zawodach": [guide("tapering-przed-maratonem"), term("schlodzenie"), term("rozbieganie")],
  "trasa-biegu-gorskiego": [guide("profil-wysokosciowy-trasy"), term("km-effort"), term("zbieg")],
  "ubior-na-bieganie-zima": [guide("bieganie-po-zmroku"), guide("bieg-noworoczny"), term("rozgrzewka")],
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
