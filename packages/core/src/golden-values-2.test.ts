import { describe, expect, it } from "vitest";
import {
  courseCostAtGrade,
  kmEffort,
  pbGap,
  verticalSpeed,
} from "./calculators";
import { carbsTarget, FUELING_DEFAULTS } from "./fueling";
import { bmi } from "./goals";
import { dewPointC, heatPaceAdjust } from "./heat-pace";
import {
  bmrMifflin,
  caffeineRangeMg,
  carboLoading,
  dailyEnergy,
  gelPlan,
  isWeightLossTooFast,
  postWorkout,
  preWorkoutCarbs,
} from "./nutrition";
import { speedAtVo2, thresholdPace } from "./paces";
import { RUN_WALK_STAGES, stageRunMin } from "./run-walk";
import { taperPlan } from "./taper";
import {
  runningCostMinetti,
  slopePace,
  treadmillEquivalent,
} from "./treadmill";
import { hrZonesFromLthr } from "./zones";
import { waterRange, waterTarget } from "./water";

// Część 2 testów regresji „złotych wartości” (część 1: golden-values.test.ts). Oczekiwane liczby pochodzą z
// opublikowanych wzorów i tabel albo z ręcznego rachunku (nie z uruchomienia funkcji); tolerancje wynikają
// z zaokrągleń w źródle.

describe("Mifflin–St Jeor: BMR = 10m + 6,25h − 5a + s (Mifflin i in. 1990)", () => {
  it("mężczyzna 30 l., 80 kg, 180 cm: 800 + 1125 − 150 + 5 = 1780 kcal", () => {
    expect(
      bmrMifflin({ weightKg: 80, heightCm: 180, ageYears: 30, sex: "male" }),
    ).toBe(1780);
  });

  it("kobieta 25 l., 60 kg, 165 cm: 600 + 1031,25 − 125 − 161 = 1345,25 kcal", () => {
    expect(
      bmrMifflin({ weightKg: 60, heightCm: 165, ageYears: 25, sex: "female" }),
    ).toBeCloseTo(1345.25, 9);
  });

  it("TDEE bez aktywności = BMR × 1,2 (współczynnik siedzącego trybu życia): 1780 × 1,2 = 2136", () => {
    const e = dailyEnergy({
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      sex: "male",
    });
    expect(e.base).toBeCloseTo(2136, 9);
    expect(e.tdee).toBeCloseTo(2136, 9);
  });
});

describe("BMI = masa / wzrost² (Quetelet; progi WHO 18,5 / 25 / 30)", () => {
  it("70 kg, 175 cm → 22,86; 100 kg, 180 cm → 30,86; 53 kg, 170 cm → 18,34", () => {
    expect(bmi(70, 175)).toBeCloseTo(22.857, 3);
    expect(bmi(100, 180)).toBeCloseTo(30.864, 3);
    expect(bmi(53, 170)).toBeCloseTo(18.339, 3);
  });

  it("granica normy WHO: 18,5 przy 170 cm to 53,465 kg", () => {
    expect(bmi(53.465, 170)).toBeCloseTo(18.5, 3);
  });
});

describe("Minetti i in. (2002): Cr(i) = 155,4i⁵ − 30,4i⁴ − 43,3i³ + 46,3i² + 19,5i + 3,6 [J/kg/m]", () => {
  it("koszt na płaskim = 3,6; +5 % = 4,6852; +10 % = 5,9682; −10 % = 2,1517; +20 % = 9,0067", () => {
    expect(runningCostMinetti(0)).toBeCloseTo(3.6, 9);
    expect(runningCostMinetti(0.05)).toBeCloseTo(4.6852, 4);
    expect(runningCostMinetti(0.1)).toBeCloseTo(5.968214, 6);
    expect(runningCostMinetti(-0.1)).toBeCloseTo(2.151706, 6);
    expect(runningCostMinetti(0.2)).toBeCloseTo(9.006688, 6);
  });

  it("tempo 5:00/km na płaskim: +5 % → 6:30 (300 × 1,30144), −10 % → 3:00 (300 × 0,59770), +10 % → 8:17", () => {
    expect(slopePace(300, 5)!.paceSecPerKm).toBe(390);
    expect(slopePace(300, -10)!.paceSecPerKm).toBe(179); // 179,31 s
    expect(slopePace(300, 10)!.paceSecPerKm).toBe(497); // 497,35 s
    expect(slopePace(300, 0)!.paceSecPerKm).toBe(300);
  });

  it("bieżnia 10 km/h przy 5 %: równoważna prędkość na płaskim 13,01 km/h (tempo 4:37)", () => {
    // 10 × 4,68520 / 3,6 = 13,0144 km/h; 3600 / 13,0144 = 276,6 s
    const r = treadmillEquivalent(10, 5)!;
    expect(r.flatSpeedKmh).toBeCloseTo(13.01, 2);
    expect(r.flatPaceSecPerKm).toBe(277);
    expect(r.treadmillPaceSecPerKm).toBe(360);
  });

  it("koszt 1 m podbiegu w metrach płaskiego: 3 % → 5,79 m; 12 % → 6,78 m; zbieg 12 % → 3,72 m, 3 % ograniczony do 4,5 m", () => {
    // (Cr(i)/Cr(0) − 1)/i oraz (1 − Cr(−i)/Cr(0))/i
    const gentle = courseCostAtGrade(3)!;
    expect(gentle.upFlatEquivalentM).toBeCloseTo(5.7915, 3);
    expect(gentle.downFlatEquivalentM).toBe(4.5); // wzór dałby 5,02 — sufit praktyczny
    const steep = courseCostAtGrade(12)!;
    expect(steep.upFlatEquivalentM).toBeCloseTo(6.7812, 3);
    expect(steep.downFlatEquivalentM).toBeCloseTo(3.7237, 3);
  });
});

describe("Daniels–Gilbert: tempo progowe T = 88 % VO₂max (Daniels, Running Formula)", () => {
  // Tabele Danielsa (tempo T na km): VDOT 40 → 5:06, VDOT 50 → 4:15, VDOT 60 → 3:40 (tolerancja ±1 s = zaokrąglenie tabeli).
  it.each([
    [40, 305.5],
    [50, 255.2],
    [60, 220.1],
  ])("VDOT %i → tempo T ≈ %f s/km", (vdot, expected) => {
    const t = thresholdPace({ t10k: 9999, fitnessIndex: vdot });
    expect(t.source).toBe("formula");
    expect(t.pace.fast).toBeCloseTo(expected, 0);
    expect(t.pace.slow).toBeCloseTo(expected, 0);
  });

  it("odwrócenie kosztu tlenowego: 44 ml/kg/min (88 % z 50) → 235,1 m/min", () => {
    // 0,000104 v² + 0,182258 v − 48,6 = 0
    expect(speedAtVo2(44)).toBeCloseTo(235.1, 1);
  });
});

describe("strefy tętna z LTHR (Friel): Z2 90 %, próg 95 %, VO₂max 103 %", () => {
  it("LTHR 160: E/L do 143, Z2 144–151, próg 152–164, VO₂max od 165", () => {
    const z = Object.fromEntries(hrZonesFromLthr(160).map((x) => [x.code, x]));
    expect(z.E).toMatchObject({ min: null, max: 143 });
    expect(z.Z2).toMatchObject({ min: 144, max: 151 }); // 0,90 × 160 = 144
    expect(z.Q).toMatchObject({ min: 152, max: 164 }); // 0,95 × 160 = 152
    expect(z.I).toMatchObject({ min: 165, max: null }); // 1,03 × 160 = 164,8
  });
});

describe("punkt rosy — wzór Magnusa (Sonntag: a = 17,62; b = 243,12 °C)", () => {
  it("20 °C / 50 % → 9,3 °C; 25 °C / 60 % → 16,7 °C; 30 °C / 50 % → 18,4 °C", () => {
    expect(dewPointC(20, 50)!).toBeCloseTo(9.26, 1);
    expect(dewPointC(25, 60)!).toBeCloseTo(16.69, 1);
    expect(dewPointC(30, 50)!).toBeCloseTo(18.44, 1);
  });

  it("wilgotność 100 % → punkt rosy równy temperaturze", () => {
    expect(dewPointC(10, 100)!).toBeCloseTo(10, 9);
    expect(dewPointC(-5, 100)!).toBeCloseTo(-5, 9);
  });
});

describe("korekta tempa na upał: reguła „temperatura + punkt rosy” w °F", () => {
  it("20 °C / 50 %: suma 116,7 °F → spowolnienie 0,8 % (0,5 % przy 110 + 0,5 pp × 0,666)", () => {
    const r = heatPaceAdjust(300, 20, 50)!;
    expect(r.comfortSumF).toBe(117);
    expect(r.slowdownPct).toBe(0.8);
    expect(r.adjustedPaceSPerKm).toBeCloseTo(300 * 1.00833, 1);
  });

  it("30 °C / 50 %: suma 151,2 °F → 4,7 % (4,5 % przy 150 + 0,12 × 1,5 pp); 5:00 → 5:14", () => {
    const r = heatPaceAdjust(300, 30, 50)!;
    expect(r.dewPointC).toBe(18.4);
    expect(r.comfortSumF).toBe(151);
    expect(r.slowdownPct).toBe(4.7);
    expect(r.adjustedPaceSPerKm).toBeCloseTo(314.04, 1);
  });

  it("35 °C / 80 %: suma 182,9 °F → 10,6 % (10 % przy 180 + 0,285 × 2 pp)", () => {
    const r = heatPaceAdjust(300, 35, 80)!;
    expect(r.comfortSumF).toBe(183);
    expect(r.slowdownPct).toBe(10.6);
  });

  it("suma ≤ 100 °F (10 °C / 100 %): brak korekty", () => {
    const r = heatPaceAdjust(300, 10, 100)!;
    expect(r.slowdownPct).toBe(0);
    expect(r.adjustedPaceSPerKm).toBe(300);
  });
});

describe("biegi górskie: km-effort (km + D+/100) i prędkość pionowa", () => {
  it("42 km i 2000 m D+ → 62 km-effort; 171 km i 10 000 m D+ → 271 km-effort", () => {
    expect(kmEffort(42, 2000)!.effortKm).toBe(62);
    expect(kmEffort(171, 10000)!.effortKm).toBe(271);
  });

  it("tempo na km-effort: 62 km-effort w 9 h → 522,6 s/km-e", () => {
    expect(kmEffort(42, 2000, 9 * 3600)!.paceSecPerEffortKm!).toBeCloseTo(
      32400 / 62,
      9,
    );
  });

  it("600 m w godzinę → 600 m/h (1000 m D+ w 1:40:00); 1000 m w 1:30 → 666,7 m/h", () => {
    const a = verticalSpeed(600, 3600)!;
    expect(a.metersPerHour).toBe(600);
    expect(a.secondsPer1000m).toBeCloseTo(6000, 6);
    expect(verticalSpeed(1000, 5400)!.metersPerHour).toBeCloseTo(666.667, 3);
  });
});

describe("ile do życiówki: różnica czasu, na km i w % (rachunek)", () => {
  it("5 km: 20:00 → 19:00 = 60 s, 12 s/km, 5 %; tempa 4:00 → 3:48", () => {
    const g = pbGap({
      distanceKm: 5,
      currentSeconds: 1200,
      targetSeconds: 1140,
    })!;
    expect(g.diffSeconds).toBe(60);
    expect(g.perKmSeconds).toBe(12);
    expect(g.percent).toBeCloseTo(5, 9);
    expect(g.currentPaceSecPerKm).toBe(240);
    expect(g.targetPaceSecPerKm).toBe(228);
  });
});

describe("woda: 30–35 ml/kg (zakres zalecany), domyślnie 33 ml/kg, krok 50 ml", () => {
  it("70 kg: zakres 2100–2450 ml; cel 33 ml/kg = 2310 → 2300 ml", () => {
    expect(waterRange(70)).toEqual({ min: 2100, max: 2450 });
    expect(waterTarget(70)).toBe(2300);
  });

  it("60 kg: 1980 → 2000 ml; 85 kg: 2805 → 2800 ml", () => {
    expect(waterTarget(60)).toBe(2000);
    expect(waterTarget(85)).toBe(2800);
  });
});

describe("żywienie podczas biegu (ACSM / Burke 2011 / Jeukendrup 2014)", () => {
  it("< 60 min: bez węglowodanów; 60–150 min: 30–60 g/h; dłużej: 60–90 g/h", () => {
    expect(carbsTarget(59 * 60).cls).toBe("none");
    const mid = carbsTarget(90 * 60);
    expect(mid.cls).toBe("mid");
    expect(mid.range).toEqual({ min: 30, max: 60 });
    expect(mid.suggestedG).toBe(45);
    const long = carbsTarget(4 * 3600);
    expect(long.cls).toBe("long");
    expect(long.range).toEqual({ min: 60, max: 90 });
    expect(long.suggestedG).toBe(75);
  });

  it("kofeina 3–6 mg/kg (ISSN 2021), sufit dzienny 400 mg (EFSA 2015)", () => {
    expect(FUELING_DEFAULTS.caffeineMgPerKg).toEqual({ min: 3, max: 6 });
    expect(FUELING_DEFAULTS.caffeineMaxMg).toBe(400);
  });

  it("żele: 3 h w 60 g/h = 180 g → 8 żeli po 25 g (7,2 zaokr. w górę) = 200 g; pierwszy w 20. min, ostatni 15 min przed metą", () => {
    const p = gelPlan({
      expectedSeconds: 3 * 3600,
      distanceKm: 30,
      carbsPerHourG: 60,
      gelCarbsG: 25,
    });
    expect(p.gels).toHaveLength(8);
    expect(p.totalCarbsG).toBe(200);
    expect(p.gels[0]!.minute).toBe(20);
    expect(p.gels[7]!.minute).toBeCloseTo(165, 9);
    expect(p.gels[1]!.minute - p.gels[0]!.minute).toBeCloseTo(145 / 7, 9);
  });

  it("przed treningiem 1–1,5 g/kg, po treningu ~1 g/kg + 30 g białka; kofeina przed startem 3–4 mg/kg", () => {
    expect(preWorkoutCarbs(70)).toEqual({ min: 70, max: 105 });
    expect(postWorkout(70)).toEqual({ carbsG: 70, proteinG: 30 });
    expect(caffeineRangeMg(70)).toEqual({ min: 210, max: 280 });
  });

  it("carbo-loading: bieg ≥ 90 min → 8–10 g/kg przez 1–3 dni (70 kg: 560–700 g/dzień)", () => {
    const c = carboLoading({ weightKg: 70, expectedMinutes: 120 });
    expect(c.gPerKg).toEqual({ min: 8, max: 10 });
    expect(c.dailyG).toEqual({ min: 560, max: 700 });
    expect(c.days).toEqual({ min: 1, max: 3 });
  });

  it("spadek wagi > 0,5 kg/tydz. to sygnał ostrzegawczy: −0,5 kg nie, −0,6 kg tak", () => {
    expect(isWeightLossTooFast(80, 79.5)).toBe(false);
    expect(isWeightLossTooFast(80, 79.4)).toBe(true);
  });
});

describe("taper: 80 / 60 / 40 % szczytu (redukcja objętości 20–60 %, Mujika i Padilla 2003)", () => {
  it("szczyt 50 km, 3 tygodnie do startu → 40, 30, 20 km", () => {
    const t = taperPlan(50, 3, "B");
    expect(t.weeks.map((w) => w.km)).toEqual([40, 30, 20]);
    expect(t.weeks.map((w) => w.weeksBeforeRace)).toEqual([2, 1, 0]);
  });

  it("2 tygodnie → 60 %, 40 % (szczyt 60 km = 36, 24); 1 tydzień → 40 %; 0 → pusty plan", () => {
    expect(taperPlan(60, 2, "B").weeks.map((w) => w.km)).toEqual([36, 24]);
    expect(taperPlan(60, 1, "B").weeks.map((w) => w.km)).toEqual([24]);
    expect(taperPlan(60, 0, "B").weeks).toEqual([]);
  });
});

describe("marszobieg: drabina 10 etapów (minuty biegu: 8, 12, 15, 20, 21, 24, 28, 25, 28, 30)", () => {
  it("suma minut biegu w etapie = powtórzenia × minuty biegu", () => {
    expect(RUN_WALK_STAGES.map(stageRunMin)).toEqual([
      8, 12, 15, 20, 21, 24, 28, 25, 28, 30,
    ]);
  });
});
