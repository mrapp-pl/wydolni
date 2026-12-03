// Task-based categories for the public /kalkulatory directory. Display only: no change to URLs or maths.
// Record<CalcId, …> makes the compiler reject a calculator without a category.
import type { CalcId } from "./registry";

export const CALC_CATEGORIES = ["paceTimes", "raceDay", "training", "conditions", "gear", "converters"] as const;
export type CalcCategory = (typeof CALC_CATEGORIES)[number];

export const CALC_CATEGORY: Record<CalcId, CalcCategory> = {
  pace: "paceTimes", predict: "paceTimes", marathon: "paceTimes", marathonPace: "paceTimes", halfPace: "paceTimes",
  tenPace: "paceTimes", fivePace: "paceTimes", fiveTarget: "paceTimes", tenTarget: "paceTimes", marathonTarget: "paceTimes",
  halfTarget: "paceTimes", fifteenPace: "paceTimes", twentyPace: "paceTimes", thirtyPace: "paceTimes", shortPace: "paceTimes",
  percentPace: "paceTimes", pbGap: "paceTimes", paceGain: "paceTimes", personalExponent: "paceTimes", criticalSpeed: "paceTimes",
  netTime: "paceTimes", watchPace: "paceTimes", stopsPace: "paceTimes", runWalkPace: "paceTimes", handicap: "paceTimes", segments: "paceTimes",
  midRace: "raceDay", splitBalance: "raceDay", paceFade: "raceDay", kmSplits: "raceDay", taper: "raceDay", carbo: "raceDay",
  gels: "raceDay", aidSplits: "raceDay", cutoff: "raceDay", kmEffort: "raceDay", naismith: "raceDay",
  trainingPaces: "training", fitnessIndex: "training", hrZones: "training", cooper: "training", runKcal: "training",
  efficiencyFactor: "training", progression: "training", weeklyVolume: "training", intensitySplit: "training", longRunShare: "training",
  intervalSession: "training", tempoSession: "training", ladderSession: "training", yasso800: "training", hillRepeats: "training",
  annualGoal: "training", distanceGoal: "training", monthChallenge: "training", runCommute: "training", cadence: "training",
  heat: "conditions", wind: "conditions", altitudePace: "conditions", outfit: "conditions", daylight: "conditions",
  slopePace: "conditions", course: "conditions", routeGrade: "conditions", treadmill: "conditions", verticalSpeed: "conditions",
  shoeMileage: "gear", shoeCost: "gear", raceBudget: "gear",
  speed: "converters", milesKm: "converters", timeConvert: "converters", paceGap: "converters", stepsDistance: "converters",
  trackLaps: "converters", trackLane: "converters", trackSplits: "converters", loopLaps: "converters", mile1500: "converters",
};
