// Lista kalkulatorów: adres strony, grupa i źródła. Teksty w packages/ui-tokens/src/i18n/pl-calc.ts
// pod kluczem calc.calculators.<id>; liczenie wyłącznie przez @wydolni/core.

export type CalcId = "pace" | "predict" | "marathon" | "marathonPace" | "halfPace" | "tenPace" | "fivePace" | "fiveTarget" | "tenTarget" | "halfTarget" | "marathonTarget" | "fifteenPace" | "twentyPace" | "thirtyPace" | "trainingPaces" | "fitnessIndex" | "hrZones" | "pbGap" | "cooper" | "runKcal" | "course" | "carbo" | "gels" | "speed" | "milesKm" | "cadence" | "segments" | "trackLaps" | "progression" | "annualGoal" | "midRace" | "treadmill" | "slopePace" | "kmEffort" | "verticalSpeed" | "taper" | "outfit" | "heat" | "cutoff" | "aidSplits" | "netTime" | "shortPace" | "naismith" | "shoeMileage" | "monthChallenge" | "daylight" | "handicap" | "wind" | "runWalkPace" | "stopsPace" | "watchPace" | "stepsDistance" | "paceGain" | "trackSplits" | "intervalSession" | "weeklyVolume" | "runCommute" | "personalExponent" | "shoeCost" | "intensitySplit" | "distanceGoal" | "altitudePace" | "raceBudget" | "loopLaps" | "mile1500" | "splitBalance" | "longRunShare" | "timeConvert" | "routeGrade" | "criticalSpeed" | "paceGap" | "ladderSession" | "tempoSession" | "trackLane";
export type CalcId = "pace" | "predict" | "marathon" | "marathonPace" | "halfPace" | "tenPace" | "fivePace" | "fiveTarget" | "tenTarget" | "halfTarget" | "marathonTarget" | "fifteenPace" | "twentyPace" | "thirtyPace" | "trainingPaces" | "fitnessIndex" | "hrZones" | "pbGap" | "cooper" | "runKcal" | "course" | "carbo" | "gels" | "speed" | "milesKm" | "cadence" | "segments" | "trackLaps" | "progression" | "annualGoal" | "midRace" | "treadmill" | "slopePace" | "kmEffort" | "verticalSpeed" | "taper" | "outfit" | "heat" | "cutoff" | "aidSplits" | "netTime" | "shortPace" | "naismith" | "shoeMileage" | "monthChallenge" | "daylight" | "handicap" | "wind" | "runWalkPace" | "stopsPace" | "watchPace" | "stepsDistance" | "paceGain" | "trackSplits" | "intervalSession" | "weeklyVolume" | "runCommute" | "personalExponent" | "shoeCost" | "intensitySplit" | "distanceGoal" | "altitudePace" | "raceBudget" | "loopLaps" | "mile1500" | "splitBalance" | "longRunShare" | "timeConvert" | "routeGrade" | "criticalSpeed" | "paceGap" | "ladderSession" | "tempoSession" | "kmSplits" | "yasso800" | "hillRepeats" | "paceFade";

export type SourceId =
  | "riegel"
  | "danielsGilbert"
  | "minetti"
  | "karvonen"
  | "friel"
  | "tanaka"
  | "burke"
  | "acsm"
  | "jeukendrup"
  | "coefficients"
  | "cooper"
  | "kmEffortRule"
  | "nielsen"
  | "bosquet"
  | "mujika"
  | "sonntag"
  | "heatRule";

export interface CalcEntry {
  id: CalcId;
  /** segment adresu: /kalkulatory/<slug> i /app/kalkulatory/<slug> */
  slug: string;
  group: "training" | "nutrition";
  sources: SourceId[];
  /** 2–3 kalkulatory polecane pod tym (linkowanie wewnętrzne); bez samego siebie */
  related: CalcId[];
}

export const CALCULATORS: readonly CalcEntry[] = [
  { id: "pace", slug: "tempo-czas-dystans", group: "training", sources: [], related: ["speed", "predict", "timeConvert"] },
  { id: "predict", slug: "prognoza-wyniku", group: "training", sources: ["riegel", "danielsGilbert"], related: ["marathon", "trainingPaces", "fitnessIndex"] },
  { id: "marathon", slug: "prognoza-maratonu", group: "training", sources: ["riegel", "danielsGilbert"], related: ["predict", "midRace", "gels"] },
  { id: "marathonPace", slug: "czas-maratonu-z-tempa", group: "training", sources: [], related: ["marathonTarget", "marathon", "thirtyPace"] },
  { id: "halfPace", slug: "czas-polmaratonu-z-tempa", group: "training", sources: [], related: ["halfTarget", "predict", "pace"] },
  { id: "tenPace", slug: "czas-10-km-z-tempa", group: "training", sources: [], related: ["tenTarget", "fifteenPace", "halfPace"] },
  { id: "fivePace", slug: "czas-5-km-z-tempa", group: "training", sources: [], related: ["fiveTarget", "predict", "pace"] },
  { id: "fiveTarget", slug: "tempo-na-5-km", group: "training", sources: [], related: ["fivePace", "shortPace", "pace"] },
  { id: "tenTarget", slug: "tempo-na-10-km", group: "training", sources: [], related: ["tenPace", "predict", "pace"] },
  { id: "marathonTarget", slug: "tempo-na-maraton", group: "training", sources: [], related: ["marathonPace", "marathon", "pace"] },
  { id: "halfTarget", slug: "tempo-na-polmaraton", group: "training", sources: [], related: ["halfPace", "predict", "pace"] },
  { id: "fifteenPace", slug: "czas-15-km-z-tempa", group: "training", sources: [], related: ["twentyPace", "halfPace", "tenPace"] },
  { id: "twentyPace", slug: "czas-20-km-z-tempa", group: "training", sources: [], related: ["halfPace", "marathonPace", "pace"] },
  { id: "thirtyPace", slug: "czas-30-km-z-tempa", group: "training", sources: [], related: ["marathon", "marathonPace", "pace"] },
  { id: "fitnessIndex", slug: "indeks-formy", group: "training", sources: ["danielsGilbert"], related: ["predict", "trainingPaces", "pbGap"] },
  { id: "trainingPaces", slug: "tempa-treningowe", group: "training", sources: ["coefficients", "danielsGilbert"], related: ["hrZones", "fitnessIndex", "pace"] },
  { id: "hrZones", slug: "strefy-tetna", group: "training", sources: ["karvonen", "friel", "tanaka"], related: ["trainingPaces", "cooper", "runKcal"] },
  { id: "speed", slug: "min-km-na-km-h", group: "training", sources: [], related: ["pace", "milesKm", "predict"] },
  { id: "milesKm", slug: "km-na-mile", group: "training", sources: [], related: ["speed", "mile1500", "marathon"] },
  { id: "mile1500", slug: "mila-i-1500-m", group: "training", sources: [], related: ["milesKm", "trackSplits", "shortPace"] },
  { id: "trackLaps", slug: "okrazenia-biezni", group: "training", sources: [], related: ["trackSplits", "trackLane", "intervalSession"] },
  { id: "cadence", slug: "kadencja-dlugosc-kroku", group: "training", sources: [], related: ["pace", "stepsDistance", "segments"] },
  { id: "segments", slug: "srednie-tempo-z-odcinkow", group: "training", sources: [], related: ["pace", "kmSplits", "handicap"] },
  { id: "progression", slug: "progresja-tygodnia", group: "training", sources: ["nielsen"], related: ["taper", "weeklyVolume", "shoeMileage"] },
  { id: "taper", slug: "taper-przed-startem", group: "training", sources: ["bosquet", "mujika"], related: ["progression", "predict", "marathon"] },
  { id: "annualGoal", slug: "cel-roczny", group: "training", sources: [], related: ["progression", "distanceGoal", "predict"] },
  { id: "distanceGoal", slug: "kiedy-dobiegne-do-celu-km", group: "training", sources: [], related: ["annualGoal", "monthChallenge", "weeklyVolume"] },
  { id: "altitudePace", slug: "tempo-na-wysokosci", group: "training", sources: [], related: ["wind", "heat", "slopePace"] },
  { id: "raceBudget", slug: "budzet-startu", group: "training", sources: [], related: ["shoeCost", "annualGoal", "distanceGoal"] },
  { id: "longRunShare", slug: "dlugi-bieg-w-tygodniu", group: "training", sources: [], related: ["intensitySplit", "weeklyVolume", "progression"] },
  { id: "timeConvert", slug: "minuty-dziesietne", group: "training", sources: [], related: ["pace", "speed", "paceGain"] },
  { id: "routeGrade", slug: "nachylenie-trasy", group: "training", sources: [], related: ["slopePace", "treadmill", "verticalSpeed"] },
  { id: "criticalSpeed", slug: "predkosc-krytyczna", group: "training", sources: [], related: ["personalExponent", "trainingPaces", "predict"] },
  { id: "paceFade", slug: "zwalnianie-tempa", group: "training", sources: [], related: ["splitBalance", "paceGain", "pace"] },
  { id: "paceGap", slug: "sekundy-na-metry", group: "training", sources: [], related: ["handicap", "pace", "speed"] },
  { id: "tempoSession", slug: "rozpiska-biegu-tempowego", group: "training", sources: [], related: ["intervalSession", "trainingPaces", "progression"] },
  { id: "ladderSession", slug: "drabinka-odcinkow", group: "training", sources: [], related: ["intervalSession", "trackSplits", "trainingPaces"] },
  { id: "trackLane", slug: "bieznia-tor", group: "training", sources: [], related: ["trackLaps", "trackSplits", "loopLaps"] },
  { id: "yasso800", slug: "yasso-800", group: "training", sources: [], related: ["marathon", "intervalSession", "predict"] },
  { id: "ladderSession", slug: "drabinka-odcinkow", group: "training", sources: [], related: ["intervalSession", "yasso800", "hillRepeats"] },
  { id: "kmSplits", slug: "analiza-kilometrow", group: "training", sources: [], related: ["splitBalance", "segments", "paceGain"] },
  { id: "hillRepeats", slug: "powtorzenia-podbiegow", group: "training", sources: ["minetti"], related: ["slopePace", "routeGrade", "ladderSession"] },
  { id: "loopLaps", slug: "ile-petli", group: "training", sources: [], related: ["trackLaps", "pace", "distanceGoal"] },
  { id: "splitBalance", slug: "pierwsza-i-druga-polowa", group: "training", sources: [], related: ["midRace", "paceGain", "paceFade"] },
  { id: "midRace", slug: "na-trasie", group: "training", sources: ["riegel"], related: ["predict", "marathon", "splitBalance"] },
  { id: "pbGap", slug: "ile-do-zyciowki", group: "training", sources: ["danielsGilbert"], related: ["predict", "paceGain", "personalExponent"] },
  { id: "cooper", slug: "vo2max-cooper", group: "training", sources: ["cooper"], related: ["hrZones", "trainingPaces", "predict"] },
  { id: "runKcal", slug: "kalorie-bieg", group: "training", sources: ["acsm"], related: ["pace", "carbo", "gels"] },
  { id: "treadmill", slug: "nachylenie-biezni", group: "training", sources: ["minetti"], related: ["speed", "trainingPaces", "course"] },
  { id: "slopePace", slug: "tempo-na-podbiegach", group: "training", sources: ["minetti"], related: ["course", "verticalSpeed", "routeGrade"] },
  { id: "kmEffort", slug: "km-effort-trail", group: "training", sources: ["kmEffortRule"], related: ["cutoff", "aidSplits", "verticalSpeed"] },
  { id: "cutoff", slug: "limit-czasowy", group: "training", sources: [], related: ["kmEffort", "verticalSpeed", "slopePace"] },
  { id: "aidSplits", slug: "miedzyczasy-trail", group: "training", sources: [], related: ["kmEffort", "verticalSpeed", "slopePace"] },
  { id: "verticalSpeed", slug: "predkosc-pionowa", group: "training", sources: [], related: ["kmEffort", "naismith", "slopePace"] },
  { id: "naismith", slug: "czas-marszu-naismith", group: "training", sources: [], related: ["kmEffort", "verticalSpeed", "cutoff"] },
  { id: "netTime", slug: "czas-netto-brutto", group: "training", sources: [], related: ["pace", "predict", "pbGap"] },
  { id: "shortPace", slug: "tempo-na-krotkich-dystansach", group: "training", sources: [], related: ["pace", "speed", "predict"] },
  { id: "outfit", slug: "co-zalozyc-na-bieg", group: "training", sources: [], related: ["heat", "daylight", "progression"] },
  { id: "daylight", slug: "swiatlo-dzienne-bieg", group: "training", sources: [], related: ["outfit", "heat", "pace"] },
  { id: "stopsPace", slug: "tempo-z-postojami", group: "training", sources: [], related: ["runCommute", "netTime", "watchPace"] },
  { id: "runWalkPace", slug: "tempo-marszobiegu", group: "training", sources: [], related: ["pace", "segments", "speed"] },
  { id: "watchPace", slug: "tempo-na-zegarku-gps", group: "training", sources: [], related: ["pace", "marathonPace", "halfPace"] },
  { id: "stepsDistance", slug: "kroki-na-kilometry", group: "training", sources: [], related: ["cadence", "speed", "pace"] },
  { id: "runCommute", slug: "bieganie-do-pracy", group: "training", sources: [], related: ["pace", "stopsPace", "wind"] },
  { id: "intervalSession", slug: "sesja-interwalowa", group: "training", sources: [], related: ["trackLaps", "ladderSession", "tempoSession"] },
  { id: "weeklyVolume", slug: "czas-biegania-w-tygodniu", group: "training", sources: [], related: ["progression", "intensitySplit", "pace"] },
  { id: "intensitySplit", slug: "spokojnie-i-mocno-w-tygodniu", group: "training", sources: [], related: ["weeklyVolume", "longRunShare", "progression"] },
  { id: "personalExponent", slug: "wykladnik-wytrzymalosci", group: "training", sources: ["riegel"], related: ["predict", "marathon", "criticalSpeed"] },
  { id: "paceGain", slug: "ile-zyskam-szybszym-tempem", group: "training", sources: [], related: ["pbGap", "pace", "predict"] },
  { id: "trackSplits", slug: "czasy-odcinkow-biezni", group: "training", sources: [], related: ["trackLaps", "shortPace", "pace"] },
  { id: "wind", slug: "tempo-na-wietrze", group: "training", sources: [], related: ["heat", "altitudePace", "outfit"] },
  { id: "handicap", slug: "start-z-handicapem", group: "training", sources: [], related: ["runWalkPace", "segments", "paceGap"] },
  { id: "monthChallenge", slug: "wyzwanie-miesieczne", group: "training", sources: [], related: ["annualGoal", "progression", "pace"] },
  { id: "shoeMileage", slug: "przebieg-butow", group: "training", sources: [], related: ["progression", "shoeCost", "annualGoal"] },
  { id: "shoeCost", slug: "koszt-kilometra-butow", group: "training", sources: [], related: ["shoeMileage", "raceBudget", "annualGoal"] },
  { id: "heat", slug: "tempo-upal", group: "training", sources: ["heatRule", "sonntag"], related: ["outfit", "wind", "pace"] },
  { id: "course", slug: "korekta-trasy", group: "training", sources: ["minetti"], related: ["slopePace", "kmEffort", "predict"] },
  { id: "carbo", slug: "carbo-loading", group: "nutrition", sources: ["burke", "acsm"], related: ["gels", "marathon", "runKcal"] },
  { id: "gels", slug: "plan-zeli", group: "nutrition", sources: ["jeukendrup", "acsm"], related: ["carbo", "marathon", "runKcal"] },
];

export function calcBySlug(slug: string): CalcEntry | undefined {
  return CALCULATORS.find((c) => c.slug === slug);
}

export function calcById(id: CalcId): CalcEntry {
  return CALCULATORS.find((c) => c.id === id)!;
}

/** Adres publicznej strony kalkulatora (link z katalogu, mapy strony). */
export const calcPath = (id: CalcId) => `/kalkulatory/${calcById(id).slug}`;
