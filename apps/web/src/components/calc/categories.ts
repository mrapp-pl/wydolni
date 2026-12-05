// Task-based categories for the public /kalkulatory directory. Display only: no change to URLs or maths.
// Record<CalcId, …> makes the compiler reject a calculator without a category.
import type { CalcId } from "./registry";

export const CALC_CATEGORIES = ["paceTimes", "goals", "adjustments", "raceDay", "training", "conditions", "gear", "converters"] as const;
export type CalcCategory = (typeof CALC_CATEGORIES)[number];

export const CALC_CATEGORY: Record<CalcId, CalcCategory> = {
  pace: "paceTimes", predict: "goals", marathon: "paceTimes", marathonPace: "paceTimes", halfPace: "paceTimes",
  tenPace: "paceTimes", fivePace: "paceTimes", fiveTarget: "goals", tenTarget: "goals", marathonTarget: "goals",
  halfTarget: "goals", fifteenPace: "paceTimes", twentyPace: "paceTimes", thirtyPace: "paceTimes", shortPace: "paceTimes",
  percentPace: "paceTimes", pbGap: "goals", paceGain: "goals", personalExponent: "goals", criticalSpeed: "goals",
  netTime: "adjustments", watchPace: "adjustments", stopsPace: "adjustments", runWalkPace: "adjustments", multisport: "adjustments", handicap: "adjustments", segments: "adjustments",
  midRace: "raceDay", splitBalance: "raceDay", paceFade: "raceDay", catchUpPace: "raceDay", timedRace: "raceDay", kmSplits: "raceDay", taper: "raceDay", carbo: "raceDay",
  gels: "raceDay", aidSplits: "raceDay", cutoff: "raceDay", kmEffort: "raceDay", naismith: "raceDay",
  trainingPaces: "training", fitnessIndex: "training", hrZones: "training", cooper: "training", runKcal: "training",
  efficiencyFactor: "training", beepTest: "training", progression: "training", weeklyVolume: "training", intensitySplit: "training", longRunShare: "training",
  intervalSession: "training", tempoSession: "training", ladderSession: "training", yasso800: "training", hillRepeats: "training",
  annualGoal: "training", distanceGoal: "training", monthChallenge: "training", runCommute: "training", cadence: "training",
  heat: "conditions", wind: "conditions", altitudePace: "conditions", outfit: "conditions", daylight: "conditions",
  slopePace: "conditions", course: "conditions", routeGrade: "conditions", treadmill: "conditions", verticalSpeed: "conditions",
  shoeMileage: "gear", shoeCost: "gear", raceBudget: "gear",
  speed: "converters", milesKm: "converters", timeConvert: "converters", paceGap: "converters", stepsDistance: "converters",
  trackLaps: "converters", trackLane: "converters", trackSplits: "converters", loopLaps: "converters", mile1500: "converters",
};
