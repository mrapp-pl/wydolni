import { describe, expect, it } from "vitest";
import {
  formatInt,
  predictionHeadlineTarget,
  normalizeClock,
  parseClockPhone,
  parseNumberInRange,
  parseDecimalInRange,
  parsePacePhone,
  CONVERSION_TABLE_HM_SECONDS,
  kmhPaceTable,
  msPaceTable,
  treadmillGoalTable,
  TREADMILL_GOAL_TIMES,
  kmEffort,
  intervalSetKm,
  naismithTime,
  cutoffMargin,
  netGunTime,
  shortDistanceTimes,
  SHORT_DISTANCES,
  effortSplits,
  verticalSpeed,
  climbTime,
  courseAdjustedTime,
  courseCostAtGrade,
  courseTimeRange,
  estimateHrmax,
  evenSplits,
  lapTimeSeconds,
  formatDecimal,
  formatDistance,
  formatPaceRange,
  formatTimeRange,
  fromKm,
  KM_PER_MILE,
  MAX_SPLITS,
  negativeSplits,
  paceBand,
  paceInUnit,
  paceToPerKm,
  parseClock,
  parseDecimal,
  pbGap,
  marathonPrediction,
  predictionTable,
  raceDistanceKm,
  runKcalEstimate,
  runKcalTable,
  RUN_KCAL_TABLE,
  convertDistance,
  popularDistancesTable,
  parseTimeOfDay,
  clockAfter,
  solvePaceTimeDistance,
  paceFromSpeedKmh,
  speedKmh,
  speedMs,
  paceFromSpeedMs,
  speedPaceTable,
  speedMph,
  t10kFromAnyResult,
  cooperEquivalents,
  vo2maxCooper,
  toKm,
  raceTimeFromPace,
  riegelConversionTable,
  CONVERSION_TABLE_5K_SECONDS,
  fitnessIndexSummary,
} from "./calculators";
import { targetPaceTable } from "./calculators";
import { DISTANCE_KM, fitnessIndex, t10kFromResult } from "./paces";
import { predictRace } from "./predict";
import { formatDuration, formatPace } from "./time";

describe("parseDecimal", () => {
  it("przecinek i kropka", () => {
    expect(parseDecimal("21,1")).toBe(21.1);
    expect(parseDecimal("21.1")).toBe(21.1);
    expect(parseDecimal(" 5 ")).toBe(5);
    expect(parseDecimal(",5")).toBe(0.5);
  });

  it("odrzuca śmieci i wyrażenia (żadnego eval)", () => {
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
    expect(parseDecimal("1+1")).toBeNull();
    expect(parseDecimal("-5")).toBeNull();
    expect(parseDecimal("1,2,3")).toBeNull();
  });
});

describe("parseClock", () => {
  it("rejects absurd and non-finite durations (cap at 100 h)", () => {
    expect(parseClock(`${"9".repeat(400)}:00`)).toBeNull();
    expect(parseClock("99999999:00")).toBeNull();
    expect(parseClock("100:00:00")).toBe(360000);
    expect(parseClock("100:00:01")).toBeNull();
    expect(parseClock("999999")).toBeNull();
  });
  it("mm:ss i g:mm:ss", () => {
    expect(parseClock("49:30")).toBe(2970);
    expect(parseClock("1:45:00")).toBe(6300);
    expect(parseClock("4:30")).toBe(270);
    expect(parseClock(" 3:05:09 ")).toBe(11109);
  });

  it("liczba bez dwukropka to minuty", () => {
    expect(parseClock("50")).toBe(3000);
    expect(parseClock("4,5")).toBe(270);
  });

  it("sekundy z ułamkiem", () => {
    expect(parseClock("4:30,5")).toBe(270.5);
  });

  it("odrzuca 4:60, 1:75:00, puste, zero i za dużo części", () => {
    expect(parseClock("4:60")).toBeNull();
    expect(parseClock("1:75:00")).toBeNull();
    expect(parseClock("")).toBeNull();
    expect(parseClock("0:00")).toBeNull();
    expect(parseClock("1:2:3:4")).toBeNull();
    expect(parseClock("4:5")).toBeNull();
    expect(parseClock("a:30")).toBeNull();
  });
});

describe("formatDecimal", () => {
  it("polski przecinek i bez -0", () => {
    expect(formatDecimal(12)).toBe("12,0");
    expect(formatDecimal(7.456, 2)).toBe("7,46");
    expect(formatDecimal(-0.01)).toBe("0,0");
    expect(formatDecimal(Number.NaN)).toBe("–");
  });
});

describe("formatDistance", () => {
  it("bez zer na końcu", () => {
    expect(formatDistance(21.0975)).toBe("21,1");
    expect(formatDistance(5)).toBe("5");
    expect(formatDistance(5.0001)).toBe("5");
    expect(formatDistance(7.456)).toBe("7,46");
    expect(formatDistance(10.5)).toBe("10,5");
  });
});

describe("formatPaceRange / formatTimeRange", () => {
  it("przedział i zwinięcie równych końców", () => {
    expect(formatPaceRange({ fast: 270, slow: 285 })).toBe("4:30–4:45");
    expect(formatPaceRange({ fast: 277.2, slow: 277.4 })).toBe("4:37");
    expect(formatPaceRange({ fast: 300, slow: 300 }, "mi")).toBe("8:03");
    expect(formatTimeRange(5957, 5984)).toBe("1:39:17–1:39:44");
    expect(formatTimeRange(59.6, 60.2)).toBe("1:00");
  });
});

describe("jednostki", () => {
  it("km ↔ mile", () => {
    expect(toKm(1, "mi")).toBe(KM_PER_MILE);
    expect(fromKm(KM_PER_MILE, "mi")).toBeCloseTo(1, 12);
    expect(toKm(10, "km")).toBe(10);
  });

  it("tempo na milę: 5:00/km ≈ 8:03/mi", () => {
    expect(formatPace(paceInUnit(300, "mi"))).toBe("8:03");
    expect(paceToPerKm(paceInUnit(300, "mi"), "mi")).toBeCloseTo(300, 9);
  });

  it("prędkość: 5:00/km = 12 km/h ≈ 7,46 mph", () => {
    expect(speedKmh(300)).toBe(12);
    expect(formatDecimal(speedMph(300)!, 2)).toBe("7,46");
    expect(speedKmh(0)).toBeNull();
  });
});

describe("solvePaceTimeDistance", () => {
  it("tempo z dystansu i czasu: 10 km w 50:00 → 5:00/km, 12 km/h", () => {
    const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm: 10, timeSeconds: 3000 })!;
    expect(r.paceSecPerKm).toBe(300);
    expect(r.speedKmh).toBe(12);
  });

  it("czas z dystansu i tempa: maraton po 5:00/km → 3:30:59", () => {
    const r = solvePaceTimeDistance({ solveFor: "time", distanceKm: 42.195, paceSecPerKm: 300 })!;
    expect(formatDuration(r.timeSeconds)).toBe("3:30:59");
  });

  it("dystans z czasu i tempa: 60 min po 6:00/km → 10 km", () => {
    const r = solvePaceTimeDistance({ solveFor: "distance", timeSeconds: 3600, paceSecPerKm: 360 })!;
    expect(r.distanceKm).toBe(10);
  });

  it("brak wartości → null", () => {
    expect(solvePaceTimeDistance({ solveFor: "pace", distanceKm: 10 })).toBeNull();
    expect(solvePaceTimeDistance({ solveFor: "time", distanceKm: 10, paceSecPerKm: 0 })).toBeNull();
  });
});

describe("evenSplits", () => {
  it("półmaraton co 5 km: ostatni na mecie", () => {
    const splits = evenSplits(21.0975, 6300, 5);
    expect(splits).toHaveLength(5);
    expect(splits[0]!.distanceKm).toBe(5);
    expect(splits[0]!.elapsedSeconds).toBeCloseTo((5 * 6300) / 21.0975, 9);
    expect(splits.at(-1)!.distanceKm).toBe(21.0975);
    expect(splits.at(-1)!.elapsedSeconds).toBeCloseTo(6300, 9);
  });

  it("równy podział bez nadmiarowego wiersza", () => {
    expect(evenSplits(10, 3000, 1)).toHaveLength(10);
  });

  it("za dużo wierszy albo złe dane → pusta lista", () => {
    expect(evenSplits(100, 36000, 100 / (MAX_SPLITS + 1))).toEqual([]);
    expect(evenSplits(0, 100, 1)).toEqual([]);
  });
});

describe("t10kFromAnyResult", () => {
  it("5K, 10K i HM jak t10kFromResult", () => {
    expect(t10kFromAnyResult(10, 2400)).toBe(t10kFromResult({ kind: "10k", timeSeconds: 2400 }));
    expect(t10kFromAnyResult(5, 1200)).toBe(t10kFromResult({ kind: "5k", timeSeconds: 1200 }));
    expect(t10kFromAnyResult(21.0975, 5400)).toBe(t10kFromResult({ kind: "hm", timeSeconds: 5400 }));
  });

  it("inny dystans przez wzór: 3000 m w 11:00 → T10K ok. 4:02/km", () => {
    const t10k = t10kFromAnyResult(3, 660)!;
    expect(t10k).toBeGreaterThan(235);
    expect(t10k).toBeLessThan(250);
  });

  it("złe dane → null", () => {
    expect(t10kFromAnyResult(0, 100)).toBeNull();
  });
});

describe("predictionTable", () => {
  it("pomija dystans wyjściowy i zgadza się z predictRace", () => {
    const rows = predictionTable(2400, 10, [5, 10, 21.0975]);
    expect(rows.map((r) => r.distanceKm)).toEqual([5, 21.0975]);
    expect(rows[1]!.prediction).toEqual(predictRace(2400, 10, 21.0975));
  });

  it("raceDistanceKm", () => {
    expect(raceDistanceKm("hm")).toBe(21.0975);
    expect(raceDistanceKm("mile")).toBe(KM_PER_MILE);
  });
});

describe("courseAdjustedTime", () => {
  it("pętla 10 km, +100 m / −100 m przy 5:00/km → +45 s", () => {
    const r = courseAdjustedTime({ distanceKm: 10, flatTimeSeconds: 3000, elevationGainM: 100 })!;
    expect(r.correctionSeconds).toBeCloseTo(45, 9);
    expect(r.timeSeconds).toBeCloseTo(3045, 9);
    expect(r.paceSecPerKm).toBeCloseTo(304.5, 9);
  });

  it("trasa z górki jest szybsza", () => {
    const r = courseAdjustedTime({ distanceKm: 10, flatTimeSeconds: 3000, elevationGainM: 0, elevationLossM: 100 })!;
    expect(r.correctionSeconds).toBeLessThan(0);
  });

  it("złe dane → null", () => {
    expect(courseAdjustedTime({ distanceKm: 0, flatTimeSeconds: 3000, elevationGainM: 10 })).toBeNull();
    expect(courseAdjustedTime({ distanceKm: 10, flatTimeSeconds: 3000, elevationGainM: -1 })).toBeNull();
  });
});

describe("pbGap", () => {
  it("10 km z 50:00 na 47:30: 150 s, 15 s/km, 5%", () => {
    const g = pbGap({ distanceKm: 10, currentSeconds: 3000, targetSeconds: 2850 })!;
    expect(g.diffSeconds).toBe(150);
    expect(g.perKmSeconds).toBe(15);
    expect(g.percent).toBe(5);
    expect(g.targetIndex).toBeGreaterThan(g.currentIndex);
    expect(g.currentIndex).toBeCloseTo(fitnessIndex(10, 3000)!, 12);
  });

  it("cel wolniejszy od życiówki → ujemna różnica", () => {
    expect(pbGap({ distanceKm: 10, currentSeconds: 3000, targetSeconds: 3100 })!.diffSeconds).toBe(-100);
  });

  it("złe dane → null", () => {
    expect(pbGap({ distanceKm: 10, currentSeconds: 0, targetSeconds: 3000 })).toBeNull();
  });
});

describe("estimateHrmax", () => {
  it("Tanaka: 40 lat → 180", () => {
    expect(estimateHrmax(40)).toBe(180);
  });

  it("poza zakresem → null", () => {
    expect(estimateHrmax(5)).toBeNull();
    expect(estimateHrmax(Number.NaN)).toBeNull();
  });
});

describe("vo2maxCooper", () => {
  it("wzór Coopera: 2400 m → ok. 42,4", () => {
    expect(vo2maxCooper(2400)).toBeCloseTo((2400 - 504.9) / 44.73, 9);
    expect(vo2maxCooper(2400)!).toBeCloseTo(42.4, 1);
  });
  it("poza zakresem albo nie-liczba → null", () => {
    expect(vo2maxCooper(799)).toBeNull();
    expect(vo2maxCooper(5001)).toBeNull();
    expect(vo2maxCooper(Number.NaN)).toBeNull();
  });
  it("rośnie z dystansem", () => {
    expect(vo2maxCooper(3000)!).toBeGreaterThan(vo2maxCooper(2500)!);
  });
});

describe("marathonPrediction", () => {
  it("zgadza się z predictionTable dla maratonu (ta sama logika co „Prognoza wyniku”)", () => {
    const row = marathonPrediction(3000, 10)!;
    const [expected] = predictionTable(3000, 10, [raceDistanceKm("marathon")]);
    expect(row).toEqual(expected);
    expect(row.distanceKm).toBeCloseTo(42.195, 3);
    expect(row.prediction.range.fast).toBeLessThanOrEqual(row.prediction.range.slow);
  });

  it("zwraca null, gdy wynik jest już z maratonu", () => {
    expect(marathonPrediction(12000, 42.195)).toBeNull();
  });
});

describe("negativeSplits", () => {
  it("suma = czas docelowy, druga połowa szybsza", () => {
    const s = negativeSplits(10, 3000, 1, 3);
    expect(s).toHaveLength(10);
    expect(s.at(-1)!.elapsedSeconds).toBeCloseTo(3000, 9);
    expect(s[4]!.elapsedSeconds).toBeCloseTo(5 * 300 * 1.03, 9);
    const first = s[0]!.elapsedSeconds;
    const last = s[9]!.elapsedSeconds - s[8]!.elapsedSeconds;
    expect(last).toBeLessThan(first);
  });

  it("0% = równe tempo", () => {
    expect(negativeSplits(10, 3000, 1, 0)).toEqual(evenSplits(10, 3000, 1));
  });

  it("półmaraton: meta równo w czasie", () => {
    expect(negativeSplits(21.0975, 6300, 5, 2).at(-1)!.elapsedSeconds).toBeCloseTo(6300, 9);
  });

  it("zły procent albo dane → pusta lista", () => {
    expect(negativeSplits(10, 3000, 1, -1)).toEqual([]);
    expect(negativeSplits(10, 3000, 1, 11)).toEqual([]);
    expect(negativeSplits(0, 3000, 1, 2)).toEqual([]);
  });
});

describe("runKcalEstimate", () => {
  it("70 kg × 10 km = 630 kcal (0,9 kcal/kg/km), 63 kcal/km", () => {
    expect(runKcalEstimate(70, 10)).toEqual({ kcal: 630, kcalPerKm: 63 });
  });

  it("zgadza się z kosztem biegu używanym w żywieniu", () => {
    expect(runKcalEstimate(82.5, 21.0975)?.kcal).toBe(Math.round(0.9 * 82.5 * 21.0975));
  });

  it("odrzuca wartości spoza zakresu i nieskończone", () => {
    expect(runKcalEstimate(20, 10)).toBeNull();
    expect(runKcalEstimate(70, 0)).toBeNull();
    expect(runKcalEstimate(70, 500)).toBeNull();
    expect(runKcalEstimate(Number.NaN, 10)).toBeNull();
  });
});

describe("paceBand", () => {
  it("równe tempo: odcinki sumują się do czasu celu, tempo stałe", () => {
    const band = paceBand({ distanceKm: 10, timeSeconds: 3000, stepKm: 1 });
    expect(band).toHaveLength(10);
    expect(band.reduce((s, r) => s + r.segmentSeconds, 0)).toBeCloseTo(3000, 9);
    expect(band.every((r) => Math.abs(r.paceSecPerKm - 300) < 1e-9)).toBe(true);
  });

  it("negatywny 2%: pierwsza połowa o 2% wolniej, meta równo w czasie celu", () => {
    const band = paceBand({ distanceKm: 21.0975, timeSeconds: 6300, stepKm: 5, negativePercent: 2 });
    const avg = 6300 / 21.0975;
    expect(band[0]!.paceSecPerKm).toBeCloseTo(avg * 1.02, 9);
    expect(band.at(-1)!.paceSecPerKm).toBeCloseTo(avg * 0.98, 9);
    expect(band.at(-1)!.elapsedSeconds).toBeCloseTo(6300, 9);
    expect(band.at(-1)!.segmentKm).toBeCloseTo(1.0975, 9);
  });

  it("formatowanie tempa nigdy nie daje „:60”", () => {
    const band = paceBand({ distanceKm: 10, timeSeconds: 3000 - 0.4, stepKm: 1, negativePercent: 2 });
    for (const r of band) expect(formatPace(r.paceSecPerKm)).not.toMatch(/:60$/);
  });

  it("złe wejście → pusta lista", () => {
    expect(paceBand({ distanceKm: 0, timeSeconds: 3000, stepKm: 1 })).toEqual([]);
    expect(paceBand({ distanceKm: 10, timeSeconds: 3000, stepKm: 1, negativePercent: 50 })).toEqual([]);
  });
});

describe("przelicznik min/km ↔ km/h", () => {
  it("5:00 → 12,0 km/h; 5:30 → 10,9 km/h", () => {
    expect(formatDecimal(speedKmh(300)!, 1)).toBe("12,0");
    expect(formatDecimal(speedKmh(330)!, 1)).toBe("10,9");
  });

  it("12 km/h → 5:00, 10 km/h → 6:00", () => {
    expect(formatPace(paceFromSpeedKmh(12)!)).toBe("5:00");
    expect(formatPace(paceFromSpeedKmh(10)!)).toBe("6:00");
  });

  it("zła prędkość → null", () => {
    expect(paceFromSpeedKmh(0)).toBeNull();
    expect(paceFromSpeedKmh(-3)).toBeNull();
    expect(paceFromSpeedKmh(Number.NaN)).toBeNull();
  });

  it("tabela 3:00–9:00 co 15 s ma 25 wierszy i nigdy nie daje „:60”", () => {
    const rows = speedPaceTable();
    expect(rows).toHaveLength(25);
    expect(rows[0]!.paceSecPerKm).toBe(180);
    expect(rows.at(-1)!.paceSecPerKm).toBe(540);
    for (const r of rows) expect(formatPace(r.paceSecPerKm)).not.toMatch(/:60$/);
  });

  it("zła tabela → pusta lista", () => {
    expect(speedPaceTable(300, 200)).toEqual([]);
    expect(speedPaceTable(0, 100)).toEqual([]);
  });
});

describe("raceTimeFromPace", () => {
  it("maraton 5:30/km = 3:52:04, półmaraton 5:00/km = 1:45:29, bez „:60”", () => {
    expect(formatDuration(raceTimeFromPace(42.195, 330)!.timeSeconds)).toBe("3:52:04");
    expect(formatDuration(raceTimeFromPace(21.0975, 300)!.timeSeconds)).toBe("1:45:29");
  });
  it("15 km przy 5:30/km = 1:22:30, międzyczasy co 1 km", () => {
    const r = raceTimeFromPace(15, 330, 1)!;
    expect(formatDuration(r.timeSeconds)).toBe("1:22:30");
    expect(r.splits).toHaveLength(15);
    expect(formatDuration(r.splits[0]!.elapsedSeconds)).toBe("5:30");
  });
  it("międzyczasy co 5 km, ostatni na mecie, półmetek = połowa czasu", () => {
    const r = raceTimeFromPace(42.195, 330)!;
    expect(r.splits.map((x) => x.distanceKm)).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 42.195]);
    expect(r.splits.at(-1)!.elapsedSeconds).toBeCloseTo(r.timeSeconds, 6);
    expect(r.halfSeconds * 2).toBeCloseTo(r.timeSeconds, 6);
  });
  it("10 km 5:00/km = 50:00, międzyczasy co 1 km (stepKm)", () => {
    const r = raceTimeFromPace(10, 300, 1)!;
    expect(formatDuration(r.timeSeconds)).toBe("50:00");
    expect(r.splits.map((x) => x.distanceKm)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(r.splits[4]!.elapsedSeconds).toBeCloseTo(1500, 6);
    expect(formatDuration(raceTimeFromPace(5, 330, 1)!.timeSeconds)).toBe("27:30");
  });
  it("5 km 5:30/km = 27:30, międzyczasy co 1 km (stepKm)", () => {
    const r = raceTimeFromPace(5, 330, 1)!;
    expect(formatDuration(r.timeSeconds)).toBe("27:30");
    expect(r.splits.map((x) => x.distanceKm)).toEqual([1, 2, 3, 4, 5]);
    expect(r.splits.at(-1)!.elapsedSeconds).toBeCloseTo(r.timeSeconds, 6);
  });
  it("30 km 5:30/km = 2:45:00, międzyczasy co 5 km", () => {
    const r = raceTimeFromPace(30, 330)!;
    expect(formatDuration(r.timeSeconds)).toBe("2:45:00");
    expect(r.splits.map((x) => x.distanceKm)).toEqual([5, 10, 15, 20, 25, 30]);
  });
  it("20 km 5:30/km = 1:50:00, międzyczasy co 1 km", () => {
    const r = raceTimeFromPace(20, 330, 1)!;
    expect(formatDuration(r.timeSeconds)).toBe("1:50:00");
    expect(formatDuration(r.halfSeconds)).toBe("55:00");
    expect(r.splits).toHaveLength(20);
    expect(r.splits[4]!.distanceKm).toBe(5);
  });
  it("zły dystans lub tempo → null", () => {
    expect(raceTimeFromPace(0, 300)).toBeNull();
    expect(raceTimeFromPace(42.195, 0)).toBeNull();
    expect(raceTimeFromPace(42.195, Number.NaN)).toBeNull();
  });
});

describe("lapTimeSeconds", () => {
  it("liczy czas okrążenia z tempa", () => {
    expect(lapTimeSeconds(300, 400)).toBe(120); // 5:00/km → 2:00 na 400 m
    expect(lapTimeSeconds(300, 200)).toBe(60);
    expect(lapTimeSeconds(255, 400)).toBeCloseTo(102, 5); // 4:15/km → 1:42
  });

  it("błędne wejście → null", () => {
    expect(lapTimeSeconds(0, 400)).toBeNull();
    expect(lapTimeSeconds(-300, 400)).toBeNull();
    expect(lapTimeSeconds(300, 0)).toBeNull();
    expect(lapTimeSeconds(Number.NaN, 400)).toBeNull();
    expect(lapTimeSeconds(300, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("runKcalTable", () => {
  it("każda komórka zgadza się z runKcalEstimate", () => {
    const rows = runKcalTable();
    expect(rows).toHaveLength(RUN_KCAL_TABLE.weightsKg.length);
    for (const row of rows) {
      row.kcal.forEach((kcal, i) => {
        expect(kcal).toBe(runKcalEstimate(row.weightKg, RUN_KCAL_TABLE.distancesKm[i]!)!.kcal);
      });
    }
  });
  it("70 kg × 10 km = 630 kcal", () => {
    expect(runKcalTable().find((r) => r.weightKg === 70)!.kcal[1]).toBe(630);
  });
  it("wartości są rosnące z masą i dystansem", () => {
    const rows = runKcalTable();
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.kcal[0]!).toBeGreaterThan(rows[i - 1]!.kcal[0]!);
    for (const row of rows) expect(row.kcal[2]!).toBeGreaterThan(row.kcal[1]!);
  });
});

describe("convertDistance i popularDistancesTable", () => {
  it("5 km ≈ 3,11 mi, 1 mila = 1,609344 km", () => {
    expect(convertDistance(5, "km")!).toBeCloseTo(3.1069, 3);
    expect(convertDistance(1, "mi")!).toBeCloseTo(1.609344, 6);
  });
  it("round-trip km → mi → km", () => {
    expect(convertDistance(convertDistance(42.195, "km")!, "mi")!).toBeCloseTo(42.195, 9);
  });
  it("0, ujemne i NaN → null", () => {
    expect(convertDistance(0, "km")).toBeNull();
    expect(convertDistance(-1, "mi")).toBeNull();
    expect(convertDistance(Number.NaN, "km")).toBeNull();
  });
  it("tabela: 10 km ≈ 6,21 mi, półmaraton ≈ 13,1 mi, maraton ≈ 26,2 mi", () => {
    const rows = popularDistancesTable();
    expect(rows.map((r) => r.id)).toEqual(["5k", "10k", "hm", "marathon"]);
    expect(rows[1]!.miles).toBeCloseTo(6.2137, 3);
    expect(rows[2]!.miles).toBeCloseTo(13.109, 2);
    expect(rows[3]!.miles).toBeCloseTo(26.219, 2);
  });
  it("tempo min/km ↔ min/mila bez „:60”", () => {
    expect(formatPace(paceInUnit(300, "mi"))).toBe("8:03");
    expect(formatPace(paceInUnit(paceToPerKm(483, "mi"), "mi"))).toMatch(/^\d+:[0-5]\d$/);
  });
});

describe("parseTimeOfDay / clockAfter", () => {
  it("parsuje godziny, odrzuca śmieci", () => {
    expect(parseTimeOfDay("9:00")).toBe(32400);
    expect(parseTimeOfDay("08.30")).toBe(30600);
    expect(parseTimeOfDay("8,30")).toBe(30600);
    expect(parseTimeOfDay("8:30")).toBe(30600);
    expect(parseTimeOfDay("24,00")).toBeNull();
    expect(parseTimeOfDay("8,3")).toBeNull();
    expect(parseTimeOfDay("24:00")).toBeNull();
    expect(parseTimeOfDay("9:60")).toBeNull();
    expect(parseTimeOfDay("abc")).toBeNull();
    expect(parseTimeOfDay("")).toBeNull();
  });
  it("start 9:00 + 3:52:04 = 12:52:04", () => {
    expect(clockAfter(32400, 3 * 3600 + 52 * 60 + 4)).toBe("12:52:04");
  });
  it("przechodzi przez północ i nie daje „:60”", () => {
    expect(clockAfter(23 * 3600 + 59 * 60, 120)).toBe("00:01:00");
    expect(clockAfter(0, 59.6)).toBe("00:01:00");
  });
});

describe("riegelConversionTable", () => {
  it("jest spójna z predictRace (kalkulator „Prognoza wyniku”) i rośnie z dystansem", () => {
    const targets = [10, DISTANCE_KM.hm, DISTANCE_KM.marathon];
    const rows = riegelConversionTable(5, CONVERSION_TABLE_5K_SECONDS, targets);
    expect(rows).toHaveLength(CONVERSION_TABLE_5K_SECONDS.length);
    for (const row of rows) {
      row.targets.forEach((t, i) => {
        expect(t.seconds).toBeCloseTo(predictRace(row.fromSeconds, 5, targets[i]!)!.riegel, 6);
      });
      expect(row.targets[0]!.seconds).toBeLessThan(row.targets[1]!.seconds);
    }
  });
  it("5 km w 25:00 → 10 km ok. 52:07 (Riegel)", () => {
    const [row] = riegelConversionTable(5, [1500], [10]);
    expect(formatDuration(Math.round(row!.targets[0]!.seconds))).toBe("52:07");
  });
  it("zły czas wejściowy pomija wiersz", () => {
    expect(riegelConversionTable(5, [0, -5], [10])).toEqual([]);
  });
});

describe("fitnessIndexSummary", () => {
  it("10 km w 50:00: indeks zgodny z fitnessIndex, równoważny czas na 10 km = wynik", () => {
    const r = fitnessIndexSummary(10, 3000)!;
    expect(r.index).toBeCloseTo(fitnessIndex(10, 3000)!, 9);
    expect(r.equivalents.map((e) => e.distanceKm)).toEqual([5, 10, 21.0975, 42.195]);
    expect(r.equivalents[1]!.seconds).toBeCloseTo(3000, 0);
    expect(r.equivalents[0]!.seconds).toBeLessThan(r.equivalents[1]!.seconds);
    expect(r.t10k).toBeCloseTo(300, 6);
  });
  it("szybszy wynik = wyższy indeks; równoważne czasy rosną z dystansem", () => {
    expect(fitnessIndexSummary(10, 2700)!.index).toBeGreaterThan(fitnessIndexSummary(10, 3000)!.index);
    const e = fitnessIndexSummary(5, 1500)!.equivalents.map((x) => x.seconds);
    expect([...e].sort((a, b) => a - b)).toEqual(e);
  });
  it("złe dane → null", () => {
    expect(fitnessIndexSummary(0, 3000)).toBeNull();
    expect(fitnessIndexSummary(10, 0)).toBeNull();
  });
});

describe("verticalSpeed", () => {
  it("600 m w 1 h = 600 m/h; 1000 m w 1:40 h", () => {
    const r = verticalSpeed(600, 3600)!;
    expect(r.metersPerHour).toBe(600);
    expect(r.secondsPer1000m).toBeCloseTo(6000, 6);
  });
  it("niepoprawne wejście = null", () => {
    expect(verticalSpeed(0, 3600)).toBeNull();
    expect(verticalSpeed(500, 0)).toBeNull();
    expect(verticalSpeed(-5, 60)).toBeNull();
    expect(verticalSpeed(NaN, 60)).toBeNull();
  });
});

describe("kmEffort", () => {
  it("km + D+/100", () => {
    const r = kmEffort(50, 2500)!;
    expect(r.effortKm).toBe(75);
    expect(r.fromGainKm).toBe(25);
    expect(r.paceSecPerEffortKm).toBeNull();
  });
  it("tempo na km-effort z czasu", () => {
    expect(kmEffort(20, 1000, 3 * 3600)!.paceSecPerEffortKm).toBeCloseTo(360, 6);
  });
  it("0 m przewyższenia = sam dystans; błędne wejście = null", () => {
    expect(kmEffort(10, 0)!.effortKm).toBe(10);
    expect(kmEffort(0, 100)).toBeNull();
    expect(kmEffort(10, -1)).toBeNull();
    expect(kmEffort(NaN, 1)).toBeNull();
    expect(kmEffort(10, 100, 0)!.paceSecPerEffortKm).toBeNull();
  });
});

describe("targetPaceTable", () => {
  it("5 km w 25:00 → 5:00 min/km (12,0 km/h); 10 km w 50:00 → 5:00", () => {
    const [r5] = targetPaceTable(5, [25 * 60]);
    expect(formatPace(r5!.paceSecPerKm)).toBe("5:00");
    expect(r5!.speedKmh).toBeCloseTo(12, 6);
    const [r10] = targetPaceTable(10, [50 * 60]);
    expect(formatPace(r10!.paceSecPerKm)).toBe("5:00");
  });
  it("5 km w 22:30 → 4:30; 5 km w 20:00 → 4:00; 5 km w 35:00 → 7:00", () => {
    const rows = targetPaceTable(5, [20 * 60, 22 * 60 + 30, 35 * 60]);
    expect(rows.map((r) => formatPace(r.paceSecPerKm))).toEqual(["4:00", "4:30", "7:00"]);
  });
  it("półmaraton: 1:45:00 → 4:59 min/km, 1:30:00 → 4:16, 2:10:00 → 6:10 (bez „:60”)", () => {
    const rows = targetPaceTable(DISTANCE_KM.hm, [105 * 60, 90 * 60, 130 * 60]);
    expect(rows.map((r) => formatPace(r.paceSecPerKm))).toEqual(["4:59", "4:16", "6:10"]);
    expect(rows[0]!.speedKmh).toBeCloseTo(12.06, 1);
  });
  it("maraton: 4:00:00 → 5:41, 3:00:00 → 4:16, 5:00:00 → 7:07 (42,195 km)", () => {
    const rows = targetPaceTable(DISTANCE_KM.marathon, [240 * 60, 180 * 60, 300 * 60]);
    expect(rows.map((r) => formatPace(r.paceSecPerKm))).toEqual(["5:41", "4:16", "7:07"]);
    expect(rows[0]!.speedKmh).toBeCloseTo(10.55, 1);
  });
  it("pomija błędne czasy i dystans", () => {
    expect(targetPaceTable(5, [0, -1, Number.NaN])).toEqual([]);
    expect(targetPaceTable(0, [1500])).toEqual([]);
  });
});

describe("CONVERSION_TABLE_HM_SECONDS (półmaraton → maraton)", () => {
  it("HM 1:50:00 daje maraton ok. 3:49 (Riegel, 2^1,06)", () => {
    const rows = riegelConversionTable(DISTANCE_KM.hm, CONVERSION_TABLE_HM_SECONDS, [DISTANCE_KM.marathon]);
    const row = rows.find((r) => r.fromSeconds === 6600);
    expect(Math.round(row!.targets[0]!.seconds)).toBe(13761);
  });
  it("wiersze rosnące, każdy maraton ponad dwukrotnie wolniejszy niż HM", () => {
    const rows = riegelConversionTable(DISTANCE_KM.hm, CONVERSION_TABLE_HM_SECONDS, [DISTANCE_KM.marathon]);
    expect(rows).toHaveLength(CONVERSION_TABLE_HM_SECONDS.length);
    for (const r of rows) expect(r.targets[0]!.seconds).toBeGreaterThan(2 * r.fromSeconds);
  });
});

describe("courseTimeRange (Minetti 2002)", () => {
  it("koszt 1 m podbiegu: ok. 5,8 m płaskiego przy 3 % i 6,8 m przy 12 %", () => {
    const gentle = courseCostAtGrade(3)!;
    const steep = courseCostAtGrade(12)!;
    expect(gentle.upFlatEquivalentM).toBeCloseTo(5.79, 2);
    expect(steep.upFlatEquivalentM).toBeCloseTo(6.78, 1);
    // zwrot ze zbiegu nie przekracza praktycznej granicy 4,5 m i maleje ze stromością
    expect(gentle.downFlatEquivalentM).toBe(4.5);
    expect(steep.downFlatEquivalentM).toBeLessThan(4.5);
  });

  it("10 km w 50:00, +300 m / −300 m: przedział mieści wynik modelu domyślnego", () => {
    const input = { distanceKm: 10, flatTimeSeconds: 3000, elevationGainM: 300 };
    const range = courseTimeRange(input)!;
    const base = courseAdjustedTime(input)!;
    expect(range.fast.timeSeconds).toBeLessThan(base.timeSeconds);
    expect(range.slow.timeSeconds).toBeGreaterThan(base.timeSeconds);
    // 300 m · 5,79 − 300 m · 4,5 = 387 m płaskiego · 0,3 s/m ≈ 116 s
    expect(range.fast.correctionSeconds).toBeCloseTo(116.1, 0);
  });

  it("bez przewyższenia przedział się zwija do czasu na płaskim; złe dane → null", () => {
    const r = courseTimeRange({ distanceKm: 10, flatTimeSeconds: 3000, elevationGainM: 0 })!;
    expect(r.fast.timeSeconds).toBe(3000);
    expect(r.slow.timeSeconds).toBe(3000);
    expect(courseTimeRange({ distanceKm: 0, flatTimeSeconds: 3000, elevationGainM: 10 })).toBeNull();
    expect(courseCostAtGrade(0)).toBeNull();
  });
});

describe("kmhPaceTable (prędkość bieżni → tempo)", () => {
  it("8–20 km/h co 0,5 daje 25 wierszy; 10 km/h = 6:00, 12 km/h = 5:00", () => {
    const rows = kmhPaceTable();
    expect(rows).toHaveLength(25);
    expect(rows.find((r) => r.kmh === 10)?.paceSecPerKm).toBe(360);
    expect(rows.find((r) => r.kmh === 12)?.paceSecPerKm).toBe(300);
  });
  it("6–22 km/h co 0,5 (strona /tabela-tempa/km-h-na-min-km): 33 wiersze = 3600/v, bez „:60”", () => {
    const rows = kmhPaceTable(6, 22, 0.5);
    expect(rows).toHaveLength(33);
    expect(rows[0]).toEqual({ paceSecPerKm: 600, kmh: 6 });
    for (const r of rows) {
      expect(r.paceSecPerKm).toBeCloseTo(3600 / r.kmh, 9);
      expect(formatPace(r.paceSecPerKm)).not.toMatch(/:60$/);
    }
    expect(formatPace(rows.find((r) => r.kmh === 22)!.paceSecPerKm)).toBe("2:44");
    expect(formatPace(rows.find((r) => r.kmh === 11)!.paceSecPerKm)).toBe("5:27");
  });
  it("zwraca pustą tablicę przy złych granicach", () => {
    expect(kmhPaceTable(0)).toEqual([]);
    expect(kmhPaceTable(12, 8)).toEqual([]);
    expect(kmhPaceTable(8, 20, 0)).toEqual([]);
  });
});

describe("treadmillGoalTable (cele na bieżni)", () => {
  const rows = treadmillGoalTable();
  const find = (d: "5k" | "10k" | "hm", min: number) => rows.find((r) => r.distance === d && r.timeSeconds === min * 60)!;

  it("ma wiersz dla każdego czasu z każdego dystansu", () => {
    expect(rows).toHaveLength(Object.values(TREADMILL_GOAL_TIMES).reduce((n, a) => n + a.length, 0));
  });
  it("10 km w 60 min = 10 km/h i tempo 6:00; 10 km w 50 min = 12 km/h i 5:00", () => {
    expect(find("10k", 60).kmh).toBeCloseTo(10, 9);
    expect(find("10k", 60).paceSecPerKm).toBe(360);
    expect(find("10k", 50).kmh).toBeCloseTo(12, 9);
    expect(find("10k", 50).paceSecPerKm).toBe(300);
  });
  it("5 km w 25 min = 12 km/h; półmaraton w 2:00 ≈ 10,5 km/h", () => {
    expect(find("5k", 25).kmh).toBeCloseTo(12, 9);
    expect(find("hm", 120).kmh).toBeCloseTo(3600 / (7200 / 21.0975), 6);
  });
  it("krótszy czas to większa prędkość, a tempo nigdy nie wychodzi jako „:60”", () => {
    for (const d of ["5k", "10k", "hm"] as const) {
      const r = rows.filter((x) => x.distance === d);
      for (let i = 1; i < r.length; i++) expect(r[i]!.kmh).toBeLessThan(r[i - 1]!.kmh);
    }
    for (const r of rows) expect(formatPace(r.paceSecPerKm)).not.toMatch(/:60$/);
  });
});

describe("cutoffMargin", () => {
  it("wymagane tempo z limitu", () => {
    const r = cutoffMargin(30, 1500, 6 * 3600)!;
    expect(r.effortKm).toBe(45);
    expect(r.requiredPaceSecPerKm).toBeCloseTo(720, 6);
    expect(r.requiredPaceSecPerEffortKm).toBeCloseTo(480, 6);
    expect(r.estimatedSeconds).toBeNull();
    expect(r.marginSeconds).toBeNull();
  });
  it("zapas i deficyt względem własnego tempa na km-effort", () => {
    expect(cutoffMargin(30, 1500, 6 * 3600, 420)!.marginSeconds).toBeCloseTo(6 * 3600 - 420 * 45, 6);
    expect(cutoffMargin(30, 1500, 6 * 3600, 600)!.marginSeconds).toBeLessThan(0);
  });
  it("błędne wejście = null", () => {
    expect(cutoffMargin(0, 100, 3600)).toBeNull();
    expect(cutoffMargin(10, -1, 3600)).toBeNull();
    expect(cutoffMargin(10, 0, 0)).toBeNull();
    expect(cutoffMargin(10, 0, NaN)).toBeNull();
  });
  it("postoje doliczają się do czasu i obniżają wymagane tempo w ruchu", () => {
    const r = cutoffMargin(30, 1500, 6 * 3600, 420, 1800)!;
    expect(r.estimatedSeconds).toBeCloseTo(420 * 45 + 1800, 6);
    expect(r.marginSeconds).toBeCloseTo(6 * 3600 - 420 * 45 - 1800, 6);
    expect(r.requiredMovingPaceSecPerEffortKm).toBeCloseTo((6 * 3600 - 1800) / 45, 6);
    expect(cutoffMargin(30, 1500, 6 * 3600)!.requiredMovingPaceSecPerEffortKm).toBeNull();
  });
  it("postoje ujemne albo dłuższe niż limit = null", () => {
    expect(cutoffMargin(30, 1500, 3600, undefined, -1)).toBeNull();
    expect(cutoffMargin(30, 1500, 3600, undefined, 3600)).toBeNull();
    expect(cutoffMargin(30, 1500, 3600, undefined, NaN)).toBeNull();
  });
  it("błędne własne tempo jest ignorowane", () => {
    expect(cutoffMargin(10, 0, 3600, 0)!.marginSeconds).toBeNull();
  });
});

describe("effortSplits", () => {
  it("dzieli czas proporcjonalnie do km-effort odcinków", () => {
    const rows = effortSplits(
      [
        { km: 10, gainM: 0 },
        { km: 20, gainM: 1000 },
      ],
      6 * 3600,
    )!;
    // odcinek 1: 10 km-effort, odcinek 2: 20 km-effort → 1/3 i 2/3 czasu
    expect(rows[0]!.sectionSeconds).toBeCloseTo(7200, 6);
    expect(rows[1]!.sectionSeconds).toBeCloseTo(14400, 6);
    expect(rows[1]!.cumulativeSeconds).toBeCloseTo(6 * 3600, 6);
    expect(rows[1]!.sectionGainM).toBe(1000);
    expect(rows[1]!.paceSecPerKm).toBeCloseTo(1440, 6);
  });
  it("płaska trasa daje równe tempo", () => {
    const rows = effortSplits([{ km: 5, gainM: 0 }, { km: 15, gainM: 0 }], 3600)!;
    expect(rows[0]!.paceSecPerKm).toBeCloseTo(240, 6);
    expect(rows[1]!.paceSecPerKm).toBeCloseTo(240, 6);
  });
  it("błędne dane = null", () => {
    expect(effortSplits([], 3600)).toBeNull();
    expect(effortSplits([{ km: 0, gainM: 0 }], 3600)).toBeNull();
    expect(effortSplits([{ km: 10, gainM: 500 }, { km: 10, gainM: 600 }], 3600)).toBeNull();
    expect(effortSplits([{ km: 10, gainM: 500 }, { km: 20, gainM: 400 }], 3600)).toBeNull();
    expect(effortSplits([{ km: 10, gainM: 0 }], 0)).toBeNull();
    expect(effortSplits([{ km: 10, gainM: -1 }], 3600)).toBeNull();
  });
});

describe("netGunTime", () => {
  it("brutto 50:00, linia po 45 s → netto 49:15, tempo 4:55,5/km na 10 km", () => {
    const r = netGunTime(3000, 45, 10)!;
    expect(r.netSeconds).toBe(2955);
    expect(r.savedSeconds).toBe(45);
    expect(r.paceSecPerKm).toBeCloseTo(295.5, 6);
  });
  it("opóźnienie 0 daje netto = brutto; bez dystansu brak tempa", () => {
    const r = netGunTime(1500, 0)!;
    expect(r.netSeconds).toBe(1500);
    expect(r.paceSecPerKm).toBeNull();
  });
  it("niepoprawne wejście = null (opóźnienie ≥ brutto, ujemne, NaN, zerowy czas)", () => {
    expect(netGunTime(100, 100)).toBeNull();
    expect(netGunTime(100, 150)).toBeNull();
    expect(netGunTime(100, -1)).toBeNull();
    expect(netGunTime(NaN, 5)).toBeNull();
    expect(netGunTime(0, 0)).toBeNull();
    expect(netGunTime(100, NaN)).toBeNull();
  });
});

describe("shortDistanceTimes", () => {
  it("tempo 4:00/km → 1000 m w 4:00, 1500 m w 6:00, 3 km w 12:00, mila 6:26,2", () => {
    const r = shortDistanceTimes(240)!;
    expect(r.map((x) => x.id)).toEqual(["1000m", "1500m", "mile", "3k"]);
    expect(r[0]!.timeSeconds).toBe(240);
    expect(r[1]!.timeSeconds).toBe(360);
    expect(r[3]!.timeSeconds).toBe(720);
    expect(r[2]!.timeSeconds).toBeCloseTo(240 * 1.609344, 6);
  });
  it("1 mila = 1,609344 km (granica: 5:00/km → 8:03, nie „8:02,8”)", () => {
    expect(SHORT_DISTANCES.find((d) => d.id === "mile")!.km).toBe(1.609344);
    expect(formatDuration(shortDistanceTimes(300)![2]!.timeSeconds)).toBe("8:03");
  });
  it("wynik z zaokrąglenia nigdy nie daje „:60”", () => {
    expect(formatDuration(shortDistanceTimes(179.7)![0]!.timeSeconds)).toBe("3:00");
  });
  it("niepoprawne tempo = null", () => {
    expect(shortDistanceTimes(0)).toBeNull();
    expect(shortDistanceTimes(-1)).toBeNull();
    expect(shortDistanceTimes(NaN)).toBeNull();
  });
});

describe("intervalSetKm", () => {
  it("liczy dystans szybkich odcinków zestawu", () => {
    expect(intervalSetKm(6, 400)).toBeCloseTo(2.4, 9);
    expect(intervalSetKm(5, 1000)).toBe(5);
  });
  it("błędne wejście → null", () => {
    expect(intervalSetKm(0, 400)).toBeNull();
    expect(intervalSetKm(2.5, 400)).toBeNull();
    expect(intervalSetKm(6, 0)).toBeNull();
    expect(intervalSetKm(6, Number.NaN)).toBeNull();
  });
});

describe("naismithTime", () => {
  it("10 km + 600 m = 2 h + 1 h = 3 h", () => {
    const r = naismithTime(10, 600)!;
    expect(r.distanceSeconds).toBe(7200);
    expect(r.ascentSeconds).toBe(3600);
    expect(r.totalSeconds).toBe(10800);
  });
  it("własna prędkość marszu 4 km/h", () => {
    expect(naismithTime(12, 0, 4)!.totalSeconds).toBe(10800);
  });
  it("sam podbieg bez dystansu jest poprawny", () => {
    expect(naismithTime(0, 300)!.totalSeconds).toBe(1800);
  });
  it("niepoprawne wejście = null", () => {
    expect(naismithTime(0, 0)).toBeNull();
    expect(naismithTime(-1, 100)).toBeNull();
    expect(naismithTime(5, -10)).toBeNull();
    expect(naismithTime(NaN, 10)).toBeNull();
    expect(naismithTime(5, 10, 0)).toBeNull();
    expect(naismithTime(5, 10, 20)).toBeNull();
  });
});

describe("climbTime", () => {
  it("600 m przy 600 m/h to godzina; odwrotność verticalSpeed", () => {
    expect(climbTime(600, 600)).toBe(3600);
    const t = climbTime(1000, 800)!;
    expect(verticalSpeed(1000, t)!.metersPerHour).toBeCloseTo(800, 9);
  });
  it("odrzuca niepoprawne wartości i literówki", () => {
    expect(climbTime(0, 600)).toBeNull();
    expect(climbTime(600, 0)).toBeNull();
    expect(climbTime(-1, 600)).toBeNull();
    expect(climbTime(600, NaN)).toBeNull();
    expect(climbTime(600, 5000)).toBeNull();
  });
});

describe("prędkość w m/s", () => {
  it("5:00 min/km = 3,33 m/s = 12 km/h", () => {
    expect(formatDecimal(speedMs(300)!, 2)).toBe("3,33");
    expect(speedKmh(300)).toBe(12);
  });
  it("3,0 m/s to tempo 5:33", () => {
    expect(formatPace(paceFromSpeedMs(3)!)).toBe("5:33");
  });
  it("odrzuca 0, ujemne i niefinitne", () => {
    for (const v of [0, -1, Infinity, NaN]) {
      expect(speedMs(v)).toBeNull();
      expect(paceFromSpeedMs(v)).toBeNull();
    }
  });
});

describe("non-finite inputs", () => {
  it("evenSplits and negativeSplits return no rows for Infinity", () => {
    expect(evenSplits(10, Infinity, 1)).toEqual([]);
    expect(evenSplits(Infinity, 3000, 1)).toEqual([]);
    expect(evenSplits(10, 3000, Infinity)).toEqual([]);
    expect(negativeSplits(10, Infinity, 1, 2)).toEqual([]);
  });
  it("t10kFromAnyResult returns null for Infinity", () => {
    expect(t10kFromAnyResult(10, Infinity)).toBeNull();
    expect(t10kFromAnyResult(Infinity, 3000)).toBeNull();
  });
});

describe("cooperEquivalents", () => {
  it("2400 m w 12 min: czasy rosną z dystansem, tempo spada, a indeks formy się zgadza", () => {
    const rows = cooperEquivalents(2400)!;
    expect(rows.map((r) => r.distanceKm)).toEqual([5, 10, 21.0975]);
    const index = fitnessIndex(2.4, 720)!;
    for (const r of rows) expect(fitnessIndex(r.distanceKm, r.timeSeconds)!).toBeCloseTo(index, 4);
    expect(rows[0]!.timeSeconds).toBeLessThan(rows[1]!.timeSeconds);
    expect(rows[1]!.timeSeconds).toBeLessThan(rows[2]!.timeSeconds);
    expect(rows[0]!.paceSPerKm).toBeGreaterThan(300); // wolniej niż 5:00/km w teście
    expect(rows[0]!.paceSPerKm).toBeLessThan(380);
    expect(rows[0]!.paceSPerKm).toBeLessThan(rows[2]!.paceSPerKm);
  });

  it("dłuższy dystans w teście = krótsze czasy", () => {
    expect(cooperEquivalents(3000)![0]!.timeSeconds).toBeLessThan(cooperEquivalents(2400)![0]!.timeSeconds);
  });

  it("null poza zakresem i dla złego wejścia", () => {
    expect(cooperEquivalents(700)).toBeNull();
    expect(cooperEquivalents(5001)).toBeNull();
    expect(cooperEquivalents(Number.NaN)).toBeNull();
  });
});

describe("msPaceTable (m/s → tempo)", () => {
  it("covers 2.0–7.0 m/s in 0.1 steps (51 rows)", () => {
    const rows = msPaceTable();
    expect(rows).toHaveLength(51);
    expect(rows[0]?.ms).toBe(2);
    expect(rows[50]?.ms).toBe(7);
  });

  it("3.0 m/s is 5:33/km and 10.8 km/h", () => {
    const row = msPaceTable().find((r) => r.ms === 3);
    expect(row).toBeDefined();
    expect(formatPace(row!.paceSecPerKm)).toBe("5:33");
    expect(row!.kmh).toBeCloseTo(10.8, 6);
    expect(row!.time5kSec).toBeCloseTo(1666.67, 1);
  });

  it("is consistent with paceFromSpeedMs and rejects bad bounds", () => {
    for (const r of msPaceTable()) expect(r.paceSecPerKm).toBeCloseTo(paceFromSpeedMs(r.ms) ?? NaN, 9);
    expect(msPaceTable(0, 5)).toEqual([]);
    expect(msPaceTable(5, 2)).toEqual([]);
    expect(msPaceTable(2, 7, 0)).toEqual([]);
  });
});

describe("phone input helpers", () => {
  it("normalizeClock: dot/comma without colon become colons, colon text is untouched", () => {
    expect(normalizeClock("4.05")).toBe("4:05");
    expect(normalizeClock("4,05")).toBe("4:05");
    expect(normalizeClock("1.39.17")).toBe("1:39:17");
    expect(normalizeClock("4:30,5")).toBe("4:30,5");
    expect(normalizeClock("45")).toBe("45");
  });
  it("parseClockPhone: 4.05, 4,05 and 4:05 mean the same", () => {
    expect(parseClockPhone("4.05")).toBe(245);
    expect(parseClockPhone("4,05")).toBe(245);
    expect(parseClockPhone("4:05")).toBe(245);
    expect(parseClockPhone("4:30,5")).toBe(270.5);
    expect(parseClockPhone("1.39.17")).toBe(5957);
  });
  it("parseClockPhone: a bare number is minutes; empty and junk are null", () => {
    expect(parseClockPhone("45")).toBe(2700);
    expect(parseClockPhone("")).toBeNull();
    expect(parseClockPhone("abc")).toBeNull();
    expect(parseClockPhone("4.75")).toBeNull();
  });
  it("parsePacePhone converts a per-mile pace to s/km", () => {
    expect(parsePacePhone("5.00", "km")).toBe(300);
    expect(parsePacePhone("8.00", "mi")).toBeCloseTo(480 / 1.609344, 6);
    expect(parsePacePhone("abc", "km")).toBeNull();
  });
  it("parseNumberInRange: min is exclusive, max inclusive", () => {
    expect(parseNumberInRange("0", 0, 10)).toBeNull();
    expect(parseNumberInRange("0,1", 0, 10)).toBe(0.1);
    expect(parseNumberInRange("10", 0, 10)).toBe(10);
    expect(parseNumberInRange("10,1", 0, 10)).toBeNull();
    expect(parseNumberInRange("", 0, 10)).toBeNull();
    expect(parseNumberInRange("abc")).toBeNull();
  });
  it("parseDecimalInRange: both ends inclusive, comma and minus sign accepted", () => {
    expect(parseDecimalInRange("5", 5, 35)).toBe(5);
    expect(parseDecimalInRange("35", 5, 35)).toBe(35);
    expect(parseDecimalInRange("27,5", 5, 35)).toBe(27.5);
    expect(parseDecimalInRange("4,9", 5, 35)).toBeNull();
    expect(parseDecimalInRange("35,1", 5, 35)).toBeNull();
    expect(parseDecimalInRange("0", 0, 4500)).toBe(0);
    expect(parseDecimalInRange("-5", -10, 10)).toBe(-5);
    expect(parseDecimalInRange("\u22125", -10, 10)).toBe(-5);
    expect(parseDecimalInRange("", 0, 10)).toBeNull();
    expect(parseDecimalInRange("abc", 0, 10)).toBeNull();
  });
});

describe("treadmillGoalTable rows used by the mobile treadmill calculator", () => {
  it("covers every distance with speeds consistent with the pace", () => {
    const rows = treadmillGoalTable();
    for (const distance of ["5k", "10k", "hm"] as const) {
      expect(rows.filter((r) => r.distance === distance).length).toBeGreaterThan(0);
    }
    for (const r of rows) expect(r.kmh).toBeCloseTo(3600 / r.paceSecPerKm, 9);
    expect(rows.find((r) => r.distance === "10k" && r.timeSeconds === 3600)?.kmh).toBeCloseTo(10, 9);
  });
});

describe("formatInt", () => {
  it("groups thousands consistently with a non-breaking space", () => {
    expect(formatInt(999)).toBe("999");
    expect(formatInt(1000)).toBe("1 000");
    expect(formatInt(6667)).toBe("6 667");
    expect(formatInt(13333)).toBe("13 333");
  });
  it("rounds, handles negatives and non-finite values", () => {
    expect(formatInt(6666.6)).toBe("6 667");
    expect(formatInt(-1500)).toBe("−1 500");
    expect(formatInt(Number.NaN)).toBe("–");
  });
});

describe("predictionHeadlineTarget", () => {
  it("picks the next common race above the source distance", () => {
    expect(predictionHeadlineTarget(1.5)).toBe("5k");
    expect(predictionHeadlineTarget(5)).toBe("10k");
    expect(predictionHeadlineTarget(10)).toBe("hm");
    expect(predictionHeadlineTarget(15)).toBe("hm");
    expect(predictionHeadlineTarget(21.0975)).toBe("marathon");
    expect(predictionHeadlineTarget(30)).toBe("marathon");
  });
  it("returns null from a marathon up", () => {
    expect(predictionHeadlineTarget(42.195)).toBeNull();
    expect(predictionHeadlineTarget(50)).toBeNull();
  });
});

describe("one Polish decimal formatter (#1859)", () => {
  it("formatDecimal: zero, thousands without grouping, negatives, no minus zero", async () => {
    const { formatDecimal: f } = await import("./activity-format");
    expect(f).toBe(formatDecimal);
    expect(formatDecimal(0, 1)).toBe("0,0");
    expect(formatDecimal(1234.5)).toBe("1234,5");
    expect(formatDecimal(-3.25, 1)).toBe("-3,3");
    expect(formatDecimal(-0.04, 1)).toBe("0,0");
  });
  it("formatDecimalTrim drops trailing zeros and keeps the Polish comma", async () => {
    const { formatDecimalTrim } = await import("./calculators");
    expect(formatDecimalTrim(0)).toBe("0");
    expect(formatDecimalTrim(5)).toBe("5");
    expect(formatDecimalTrim(2.5, 1)).toBe("2,5");
    expect(formatDecimalTrim(1234.5)).toBe("1234,5");
    expect(formatDecimalTrim(-0.5)).toBe("-0,5");
    expect(formatDecimalTrim(12.349)).toBe("12,35");
    expect(formatDecimalTrim(10, 0)).toBe("10");
    expect(formatDecimalTrim(Number.NaN)).toBe("–");
  });
  it("formatDecimalSigned writes a real minus sign and a plus, and no sign for zero", async () => {
    const { formatDecimalSigned } = await import("./calculators");
    expect(formatDecimalSigned(-0.6)).toBe("−0,6");
    expect(formatDecimalSigned(-1)).toBe("−1");
    expect(formatDecimalSigned(0.64)).toBe("+0,6");
    expect(formatDecimalSigned(-0.04)).toBe("0");
    expect(formatDecimalSigned(0.04)).toBe("0");
    expect(formatDecimalSigned(Number.NaN)).toBe("–");
  });
  it("toPolishDecimalText swaps the first dot only", async () => {
    const { toPolishDecimalText } = await import("./calculators");
    expect(toPolishDecimalText("1.5")).toBe("1,5");
    expect(toPolishDecimalText("12")).toBe("12");
  });
});
