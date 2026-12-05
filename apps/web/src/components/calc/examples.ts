// Przykłady pod kalkulatorami — liczone przy budowie strony tymi samymi funkcjami @wydolni/core
// co część interaktywna, więc tekst przykładu nigdy nie rozjedzie się z wynikiem kalkulatora.

import { naismithTime, netGunTime, distanceForLaps, lapsForDistance, combineSegments, cadenceFromStep, stepLengthM, convertDistance, paceFromSpeedKmh, speedKmh, courseAdjustedTime, formatDecimal, kmEffort, cutoffMargin, effortSplits, verticalSpeed, marathonPrediction, paceInUnit, raceTimeFromPace, pbGap, predictionTable, solvePaceTimeDistance, runKcalEstimate, vo2maxCooper, fitnessIndexSummary } from "@wydolni/core/calculators";
import { carboLoading, gelPlan } from "@wydolni/core/nutrition";
import { DISTANCE_KM, t10kFromResult, trainingPaces } from "@wydolni/core/paces";
import { taperPlan } from "@wydolni/core/taper";
import { annualGoal } from "@wydolni/core/annual-goal";
import { handicapStart } from "@wydolni/core/handicap-start";
import { daylightForDay, formatClockMinutes } from "@wydolni/core/daylight";
import { slopePace, treadmillEquivalent } from "@wydolni/core/treadmill";
import { routeGrade } from "@wydolni/core/route-grade";
import { criticalSpeed } from "@wydolni/core/critical-speed";
import { yasso800 } from "@wydolni/core/yasso-800";
import { tempoSession } from "@wydolni/core/tempo-session";
import { hillRepeats } from "@wydolni/core/hill-repeats";
import { ladderSession } from "@wydolni/core/ladder-session";
import { paceGap } from "@wydolni/core/pace-gap";
import { paceAtPercent } from "@wydolni/core/percent-pace";
import { beepTestResult } from "@wydolni/core/beep-test";
import { efficiencyFactor } from "@wydolni/core/efficiency-factor";
import { paceFade } from "@wydolni/core/pace-fade";
import { catchUpPace } from "@wydolni/core/catch-up-pace";
import { timedRaceDistance } from "@wydolni/core/timed-race";
import { stopsPace } from "@wydolni/core/stops-pace";
import { runWalkPace } from "@wydolni/core/run-walk-pace";
import { swimToKmPace } from "@wydolni/core/multisport-pace";
import { windPaceAdjust } from "@wydolni/core/wind-pace";
import { stepsToKm } from "@wydolni/core/steps-distance";
import { runCommute } from "@wydolni/core/run-commute";
import { intervalSession } from "@wydolni/core/interval-session";
import { intensitySplit } from "@wydolni/core/intensity-split";
import { shoeCost } from "@wydolni/core/shoe-cost";
import { distanceGoal } from "@wydolni/core/distance-goal";
import { altitudePace } from "@wydolni/core/altitude-pace";
import { raceBudget } from "@wydolni/core/race-budget";
import { mileTo1500 } from "@wydolni/core/mile-1500";
import { splitBalance } from "@wydolni/core/split-balance";
import { toDecimalMinutes } from "@wydolni/core/time-convert";
import { longRunShare } from "@wydolni/core/long-run-share";
import { loopLaps } from "@wydolni/core/loop-laps";
import { trackLane } from "@wydolni/core/track-lane";
import { analyzeKmSplits } from "@wydolni/core/km-splits";
import { weeklyVolume } from "@wydolni/core/weekly-volume";
import { personalExponent } from "@wydolni/core/personal-exponent";
import { paceGainTable } from "@wydolni/core/pace-gain";
import { trackSplits } from "@wydolni/core/track-splits";
import { watchPace } from "@wydolni/core/watch-pace";
import { heatPaceAdjust } from "@wydolni/core/heat-pace";
import { monthlyChallengePlan } from "@wydolni/core/month-challenge";
import { shoeReplacementForecast } from "@wydolni/core/shoes";
import { outfitFor } from "@wydolni/core/outfit";
import { midRaceAdjust } from "@wydolni/core/predict";
import { progressionRange } from "@wydolni/core/rules";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { resolveHrZones } from "@wydolni/core/zones";
import { tp } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { formatHrRange, formatPaceRange, formatSignedDuration, formatTimeRange as range } from "./format";
import type { CalcId } from "./registry";

export function calcExample(id: CalcId): string {
  switch (id) {
    case "pace": {
      const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm: 10, timeSeconds: 50 * 60 })!;
      const marathon = solvePaceTimeDistance({ solveFor: "time", distanceKm: DISTANCE_KM.marathon, paceSecPerKm: 300 })!;
      return tc("calc.calculators.pace.example", {
        pace: formatPace(r.paceSecPerKm),
        paceMi: formatPace(paceInUnit(r.paceSecPerKm, "mi")),
        speed: formatDecimal(r.speedKmh, 1),
        marathon: formatDuration(marathon.timeSeconds),
      });
    }
    case "predict": {
      const [hm, marathon] = predictionTable(50 * 60, 10, [DISTANCE_KM.hm, DISTANCE_KM.marathon]);
      return tc("calc.calculators.predict.example", {
        hm: range(hm!.prediction.range.fast, hm!.prediction.range.slow),
        marathon: range(marathon!.prediction.range.fast, marathon!.prediction.range.slow),
      });
    }
    case "marathon": {
      const m = marathonPrediction(50 * 60, 10)!.prediction;
      return tc("calc.calculators.marathon.example", { marathon: range(m.range.fast, m.range.slow) });
    }
    case "marathonPace":
      return tc("calc.calculators.marathonPace.example", { time: formatDuration(raceTimeFromPace(DISTANCE_KM.marathon, 330)!.timeSeconds) });
    case "halfPace":
      return tc("calc.calculators.halfPace.example", { time: formatDuration(raceTimeFromPace(DISTANCE_KM.hm, 300)!.timeSeconds) });
    case "tenPace":
      return tc("calc.calculators.tenPace.example", { time: formatDuration(raceTimeFromPace(DISTANCE_KM["10k"], 300)!.timeSeconds) });
    case "fivePace":
      return tc("calc.calculators.fivePace.example", { time: formatDuration(raceTimeFromPace(DISTANCE_KM["5k"], 330)!.timeSeconds) });
    case "fiveTarget":
    case "tenTarget":
    case "halfTarget":
    case "marathonTarget": {
      const [km, goal] =
        id === "fiveTarget"
          ? ([DISTANCE_KM["5k"], 25 * 60] as const)
          : id === "tenTarget"
            ? ([DISTANCE_KM["10k"], 50 * 60] as const)
            : id === "halfTarget"
              ? ([DISTANCE_KM.hm, 105 * 60] as const)
              : ([DISTANCE_KM.marathon, 240 * 60] as const);
      const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm: km, timeSeconds: goal })!;
      return tc(`calc.calculators.${id}.example`, { speed: formatDecimal(r.speedKmh, 1) });
    }
    case "fifteenPace":
      return tc("calc.calculators.fifteenPace.example", { time: formatDuration(raceTimeFromPace(15, 330)!.timeSeconds) });
    case "twentyPace":
      return tc("calc.calculators.twentyPace.example", { time: formatDuration(raceTimeFromPace(20, 330)!.timeSeconds) });
    case "thirtyPace":
      return tc("calc.calculators.thirtyPace.example", { time: formatDuration(raceTimeFromPace(30, 330)!.timeSeconds) });
    case "fitnessIndex": {
      const r = fitnessIndexSummary(10, 3000)!;
      return tc("calc.calculators.fitnessIndex.example", { index: formatDecimal(r.index, 1), hm: formatDuration(Math.round(r.equivalents[2]!.seconds)) });
    }
    case "trainingPaces": {
      const paces = trainingPaces(t10kFromResult({ kind: "10k", timeSeconds: 50 * 60 })!);
      return tc("calc.calculators.trainingPaces.example", {
        easy: formatPaceRange(paces.E, "km"),
        q: formatPaceRange(paces.Q, "km"),
        i: formatPaceRange(paces.I, "km"),
      });
    }
    case "hrZones": {
      const zones = resolveHrZones({ hrmax: 190 })!.zones;
      const easy = zones.find((z) => z.code === "E")!;
      const q = zones.find((z) => z.code === "Q")!;
      return tc("calc.calculators.hrZones.example", { easy: easy.max ?? "", q: formatHrRange(q) });
    }
    case "pbGap": {
      const g = pbGap({ distanceKm: 10, currentSeconds: 50 * 60, targetSeconds: 47 * 60 + 30 })!;
      return tc("calc.calculators.pbGap.example", {
        diff: formatDuration(g.diffSeconds),
        perKm: formatDecimal(g.perKmSeconds, 0),
        percent: formatDecimal(g.percent, 1),
      });
    }
    case "speed":
      return tc("calc.calculators.speed.example", { kmh: formatDecimal(speedKmh(330)!, 1), pace: formatPace(paceFromSpeedKmh(12)!) });
    case "trackLaps":
      return tc("calc.calculators.trackLaps.example", { laps: formatDecimal(lapsForDistance(5, 400)!, 1), km: formatDecimal(distanceForLaps(25, 400)!, 0) });
    case "cadence":
      return tc("calc.calculators.cadence.example", { step: formatDecimal(stepLengthM(300, 170)!, 2), cadence: Math.round(cadenceFromStep(300, 1.2)!) });
    case "segments": {
      const r = combineSegments([
        { distanceKm: 2, timeSeconds: 2 * 390 },
        { distanceKm: 5, timeSeconds: 5 * 300 },
        { distanceKm: 1, timeSeconds: 360 },
      ])!;
      return tc("calc.calculators.segments.example", { distance: formatDecimal(r.distanceKm, 0), pace: formatPace(r.paceSecPerKm) });
    }
    case "milesKm":
      return tc("calc.calculators.milesKm.example", { miles: formatDecimal(convertDistance(10, "km")!, 2), pace: formatPace(paceInUnit(300, "mi")) });
    case "taper": {
      const w = taperPlan(50, 3, "B").weeks;
      return tc("calc.calculators.taper.example", { a: formatDecimal(w[0]!.km, 0), b: formatDecimal(w[1]!.km, 0), c: formatDecimal(w[2]!.km, 0) });
    }
    case "annualGoal": {
      const r = annualGoal({ goalKm: 1000, year: 2027, today: "2027-01-01" })!;
      return tc("calc.calculators.annualGoal.example", { week: formatDecimal(r.kmPerWeek, 1), run: formatDecimal(r.kmPerRun, 1) });
    }
    case "treadmill":
      return tc("calc.calculators.treadmill.example", { pace: treadmillEquivalent(10, 5)!.flatPaceLabel });
    case "slopePace":
      return tc("calc.calculators.slopePace.example", { pace: slopePace(360, 10)!.paceLabel });
    case "kmEffort":
      return tc("calc.calculators.kmEffort.example", { effort: formatDecimal(kmEffort(50, 2500)!.effortKm, 0) });
    case "verticalSpeed":
      return tc("calc.calculators.verticalSpeed.example", { vam: formatDecimal(verticalSpeed(600, 3600)!.metersPerHour, 0) });
    case "naismith":
      return tc("calc.calculators.naismith.example", { time: formatDuration(Math.round(naismithTime(10, 600)!.totalSeconds)) });
    case "cutoff":
      return tc("calc.calculators.cutoff.example", { pace: formatPace(Math.round(cutoffMargin(30, 1500, 6 * 3600)!.requiredPaceSecPerKm)) });
    case "aidSplits": {
      const rows = effortSplits([{ km: 20, gainM: 200 }, { km: 40, gainM: 1800 }], 8 * 3600)!;
      return tc("calc.calculators.aidSplits.example", { first: formatDuration(Math.round(rows[0]!.cumulativeSeconds)) });
    }
    case "netTime":
      return tc("calc.calculators.netTime.example", { net: formatDuration(netGunTime(3000, 45)!.netSeconds) });
    case "shortPace":
      return tc("calc.calculators.shortPace.example", { time: formatDuration(solvePaceTimeDistance({ solveFor: "time", distanceKm: 1, paceSecPerKm: 240 })!.timeSeconds) });
    case "handicap": {
      const h = handicapStart(300, 360, 10)!;
      return tc("calc.calculators.handicap.example", { delay: formatDuration(h.delaySeconds) });
    }
    case "monthChallenge": {
      const p = monthlyChallengePlan({ goalKm: 100, month: "2027-01-01", runsPerWeek: 4 })!;
      return tc("calc.calculators.monthChallenge.example", { week: formatDecimal(p.kmPerWeek, 1) });
    }
    case "daylight": {
      const d = daylightForDay("warszawa", "2026-12-21")!;
      return tc("calc.calculators.daylight.example", { sunrise: formatClockMinutes(d.sunrise), sunset: formatClockMinutes(d.sunset) });
    }
    case "shoeMileage": {
      const f = shoeReplacementForecast({ currentKm: 350, weeklyKm: 30, today: "2026-12-31" })!;
      return tc("calc.calculators.shoeMileage.example", { weeks: tp("calc.calculators.shoeMileage.exampleWeeks", Math.round(f.weeks)), km: formatDecimal(f.remainingKm, 0) });
    }
    case "stopsPace": {
      const s = stopsPace({ distanceKm: 10, goalSeconds: 3000, stops: 4, stopSeconds: 15 })!;
      return tc("calc.calculators.stopsPace.example", { pace: formatPace(s.movingPaceSPerKm) });
    }
    case "multisport":
      return tc("calc.calculators.multisport.example", { pace: formatPace(swimToKmPace(120)!) });
    case "runWalkPace": {
      const r = runWalkPace({ runPaceSPerKm: 360, walkPaceSPerKm: 720, runS: 60, walkS: 60 })!;
      return tc("calc.calculators.runWalkPace.example", { pace: formatPace(r.averagePaceSPerKm) });
    }
    case "watchPace": {
      const w = watchPace(42.195, 4 * 3600, 1)!;
      return tc("calc.calculators.watchPace.example", { pace: formatPace(w.watchPaceSPerKm) });
    }
    case "stepsDistance":
      return tc("calc.calculators.stepsDistance.example", { km: formatDecimal(stepsToKm(10000, 0.75)!, 1) });
    case "runCommute": {
      const c = runCommute({ oneWayKm: 5, paceSPerKm: 360, daysPerWeek: 2, weeksPerYear: 46 })!;
      return tc("calc.calculators.runCommute.example", { km: formatDecimal(c.yearlyKm, 0) });
    }
    case "intervalSession": {
      const s = intervalSession({ reps: 6, segmentM: 400, paceSPerKm: 240, restSeconds: 90 })!;
      return tc("calc.calculators.intervalSession.example", { total: formatDuration(s.totalSeconds) });
    }
    case "intensitySplit": {
      const s = intensitySplit(40, 20, 2)!;
      return tc("calc.calculators.intensitySplit.example", { hard: formatDecimal(s.hardKm, 0), easy: formatDecimal(s.easyKm, 0) });
    }
    case "shoeCost": {
      const c = shoeCost(600, 600, 30)!;
      return tc("calc.calculators.shoeCost.example", { perKm: formatDecimal(c.zlPerKm, 2) });
    }
    case "distanceGoal": {
      const g = distanceGoal(1000, 250, 25)!;
      return tc("calc.calculators.distanceGoal.example", { weeks: tp("calc.calculators.distanceGoal.exampleWeeks", Math.round(g.weeks)) });
    }
    case "altitudePace": {
      const a = altitudePace(300, 2000)!;
      return tc("calc.calculators.altitudePace.example", { pace: formatPace(a.adjustedPaceSPerKm) });
    }
    case "raceBudget": {
      const b = raceBudget(150, 100, 200, 0, 21.0975, 1)!;
      return tc("calc.calculators.raceBudget.example", { total: formatDecimal(b.totalZl, 0) });
    }
    case "mile1500": {
      const m = mileTo1500(360)!;
      return tc("calc.calculators.mile1500.example", { time: formatDuration(m.seconds1500) });
    }
    case "splitBalance": {
      const s = splitBalance(10, 1530, 1470)!;
      return tc("calc.calculators.splitBalance.example", { percent: formatDecimal(Math.abs(s.differencePercent), 1) });
    }
    case "routeGrade":
      return tc("calc.calculators.routeGrade.example", { grade: formatDecimal(routeGrade(2, 100)!.gradePct, 1) });
    case "criticalSpeed": {
      const c = criticalSpeed({ km: 3, seconds: 750 }, { km: 5, seconds: 1300 })!;
      return tc("calc.calculators.criticalSpeed.example", { pace: formatPace(c.paceSPerKm), reserve: String(c.reserveM) });
    }
    case "percentPace":
      return tc("calc.calculators.percentPace.example", { pace: formatPace(paceAtPercent(300, 85)!.paceSPerKm) });
    case "beepTest":
      return tc("calc.calculators.beepTest.example", { shuttles: String(beepTestResult(7, 5)!.totalShuttles), distance: String(beepTestResult(7, 5)!.distanceM) });
    case "efficiencyFactor":
      return tc("calc.calculators.efficiencyFactor.example", { ef: formatDecimal(efficiencyFactor(360, 150)!, 2) });
    case "timedRace": {
      const r = timedRaceDistance(6 * 3600, 390, 6, 5)!;
      return tc("calc.calculators.timedRace.example", { km: formatDecimal(r.distanceKm, 1), pace: formatPace(r.averagePaceSPerKm) });
    }
    case "catchUpPace":
      return tc("calc.calculators.catchUpPace.example", { pace: formatPace(Math.round(catchUpPace(3000, 10, 1560, 5)!.requiredPaceSecPerKm!)) });
    case "paceFade": {
      const f = paceFade(300, 10, 10)!;
      return tc("calc.calculators.paceFade.example", { time: formatDuration(f.totalSeconds), lost: formatDuration(f.lostSeconds) });
    }
    case "paceGap":
      return tc("calc.calculators.paceGap.example", { meters: String(paceGap(300, 10)!.gapMeters) });
    case "yasso800":
      return tc("calc.calculators.yasso800.example", { marathon: formatDuration(yasso800(200)!.marathonSeconds) });
    case "tempoSession": {
      const s = tempoSession({ mode: "progressive", mainMinutes: 40, paceSPerKm: 330, segments: 4, stepSPerKm: 10 })!;
      return tc("calc.calculators.tempoSession.example", { km: formatDecimal(s.mainKm, 1), pace: formatPace(Math.round(s.averagePaceSPerKm)) });
    }
    case "hillRepeats": {
      const h = hillRepeats({ gradePercent: 6, repeatMeters: 200, reps: 8, flatPaceSPerKm: 300, jogPaceSPerKm: 420 })!;
      return tc("calc.calculators.hillRepeats.example", { gain: String(h.totalGainM), total: formatDuration(Math.round(h.totalSeconds)) });
    }
    case "ladderSession": {
      const s = ladderSession({ segmentsM: [400, 800, 1200, 800, 400], paceSPerKm: 240, restSeconds: 90 })!;
      return tc("calc.calculators.ladderSession.example", { km: formatDecimal(s.workKm, 1), total: formatDuration(Math.round(s.totalSeconds)) });
    }
    case "timeConvert":
      return tc("calc.calculators.timeConvert.example", { value: formatDecimal(toDecimalMinutes(270) ?? 0, 1) });
    case "longRunShare": {
      const l = longRunShare(40, 12)!;
      return tc("calc.calculators.longRunShare.example", { share: formatDecimal(l.sharePercent, 0) });
    }
    case "trackLane": {
      const l = trackLane(4, 25, 300)!;
      return tc("calc.calculators.trackLane.example", { total: formatDecimal(l.extraTotalM, 0), seconds: formatDuration(l.extraSeconds) });
    }
    case "kmSplits": {
      const k = analyzeKmSplits([310, 305, 300, 302, 308, 312])!;
      return tc("calc.calculators.kmSplits.example", { average: formatPace(k.averagePaceSPerKm), spread: String(k.spreadSPerKm) });
    }
    case "loopLaps": {
      const l = loopLaps(2.5, 21.0975)!;
      return tc("calc.calculators.loopLaps.example", { laps: formatDecimal(l.lapsToReach, 0), distance: formatDecimal(l.distanceToReachKm, 1) });
    }
    case "weeklyVolume": {
      const w = weeklyVolume(30, 360, 3)!;
      return tc("calc.calculators.weeklyVolume.example", { time: formatDuration(w.weeklySeconds) });
    }
    case "personalExponent": {
      const r = personalExponent({ km: 5, seconds: 1500 }, { km: 21.0975, seconds: 6900 })!;
      return tc("calc.calculators.personalExponent.example", { k: formatDecimal(r.exponent, 2) });
    }
    case "paceGain": {
      const m = paceGainTable(300, 10)!.find((r) => r.id === "marathon")!;
      return tc("calc.calculators.paceGain.example", { saved: formatDuration(m.savedSeconds) });
    }
    case "trackSplits": {
      const lap = trackSplits(240)!.find((r) => r.distanceM === 400)!;
      return tc("calc.calculators.trackSplits.example", { time: formatDuration(lap.seconds) });
    }
    case "wind": {
      const w = windPaceAdjust(300, 6, 0)!;
      return tc("calc.calculators.wind.example", { pct: formatDecimal(w.changePct, 1), pace: formatPace(w.adjustedPaceSPerKm) });
    }
    case "heat": {
      const h = heatPaceAdjust(300, 28, 70)!;
      return tc("calc.calculators.heat.example", { pct: formatDecimal(h.slowdownPct, 1), pace: formatPace(h.adjustedPaceSPerKm) });
    }
    case "outfit": {
      const o = outfitFor({ tempC: 2, windKmh: 15, rain: "none" })!;
      return tc("calc.calculators.outfit.example", { feels: formatDecimal(o.feelsLikeC, 1), dress: formatDecimal(o.dressForC, 1) });
    }
    case "midRace": {
      const r = midRaceAdjust({ distanceKm: DISTANCE_KM.hm, goalS: 6300, atKm: 10, elapsedS: 3000 })!;
      return tc("calc.calculators.midRace.example", { delta: formatDuration(Math.abs(r.deltaS)), pace: formatPace(r.requiredPaceSPerKm!) });
    }
    case "progression": {
      const r = progressionRange([30, 32, 35, 38])!;
      return tc("calc.calculators.progression.example", { km: formatDecimal(r.maxKm, 1) });
    }
    case "cooper":
      return tc("calc.calculators.cooper.example", { value: formatDecimal(vo2maxCooper(2400)!, 1) });
    case "runKcal":
      return tc("calc.calculators.runKcal.example", { value: runKcalEstimate(70, 10)!.kcal });
    case "course": {
      const r = courseAdjustedTime({ distanceKm: 10, flatTimeSeconds: 50 * 60, elevationGainM: 100 })!;
      return tc("calc.calculators.course.example", { time: formatDuration(r.timeSeconds), correction: formatSignedDuration(r.correctionSeconds) });
    }
    case "carbo": {
      const plan = carboLoading({ weightKg: 70, expectedMinutes: 225 });
      return tc("calc.calculators.carbo.example", { min: Math.round(plan.dailyG.min), max: Math.round(plan.dailyG.max) });
    }
    case "gels": {
      const plan = gelPlan({ distanceKm: DISTANCE_KM.marathon, expectedSeconds: 3.5 * 3600, carbsPerHourG: 60, gelCarbsG: 25 });
      const first = plan.gels[0]!;
      const last = plan.gels.at(-1)!;
      return tc("calc.calculators.gels.example", {
        count: tp("calc.calculators.gels.gelsCount", plan.gels.length),
        first: Math.round(first.minute),
        last: formatDuration(last.minute * 60),
      });
    }
  }
}
