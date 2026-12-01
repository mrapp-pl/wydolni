import { describe, expect, it } from "vitest";
import {
  cadenceFromStep,
  climbTime,
  evenSplits,
  intervalSetKm,
  naismithTime,
  negativeSplits,
  netGunTime,
  paceFromSpeedKmh,
  solvePaceTimeDistance,
  stepsPerKm,
  vo2maxCooper,
} from "./calculators";
import { neatFromSteps } from "./nutrition";
import { DISTANCE_KM, fitnessIndex, sustainableVo2Fraction, timeForFitnessIndex, vo2AtSpeed } from "./paces";
import { riegel } from "./predict";
import { hrZonesFromHrmax, karvonenZones } from "./zones";

// Część 3 testów regresji „złotych wartości” (części 1 i 2: golden-values.test.ts, golden-values-2.test.ts).
// Oczekiwane liczby pochodzą z opublikowanych tabel albo z rachunku wzoru wykonanego niezależnie od kodu
// (osobny skrypt); tolerancje wynikają z zaokrągleń w źródle.

describe("Daniels–Gilbert: kolejne punkty tabeli VDOT i wzoru (Daniels, Running Formula)", () => {
  it("koszt tlenowy: 200 m/min → 36,0116; 350 m/min → 71,9303 ml/kg/min", () => {
    // −4,6 + 0,182258·200 + 0,000104·200² = −4,6 + 36,4516 + 4,16
    expect(vo2AtSpeed(200)).toBeCloseTo(36.0116, 6);
    // −4,6 + 0,182258·350 + 0,000104·350² = −4,6 + 63,7903 + 12,74
    expect(vo2AtSpeed(350)).toBeCloseTo(71.9303, 6);
  });

  it("ułamek VO2max: 5 min → 1,09146; 10 min → 1,01000; 30 min → 0,93003; 60 min → 0,88801; 180 min → 0,81899", () => {
    expect(sustainableVo2Fraction(5)).toBeCloseTo(1.09146, 4);
    expect(sustainableVo2Fraction(10)).toBeCloseTo(1.01, 4);
    expect(sustainableVo2Fraction(30)).toBeCloseTo(0.93003, 4);
    expect(sustainableVo2Fraction(60)).toBeCloseTo(0.88801, 4);
    expect(sustainableVo2Fraction(180)).toBeCloseTo(0.81899, 4);
  });

  it("VDOT 40 → 5K 24:08, 10K 50:03; VDOT 30 → 5K 30:40, 10K 63:46 (tabela Danielsa, tolerancja 5 s)", () => {
    expect(Math.abs(timeForFitnessIndex(40, 5)! - (24 * 60 + 8))).toBeLessThan(5);
    expect(Math.abs(timeForFitnessIndex(40, 10)! - (50 * 60 + 3))).toBeLessThan(5);
    expect(Math.abs(timeForFitnessIndex(30, 5)! - (30 * 60 + 40))).toBeLessThan(5);
    expect(Math.abs(timeForFitnessIndex(30, 10)! - (63 * 60 + 46))).toBeLessThan(5);
  });

  it("VDOT 50 → maraton 3:10:49 (tabela, tolerancja 15 s)", () => {
    expect(Math.abs(timeForFitnessIndex(50, DISTANCE_KM.marathon)! - (3 * 3600 + 10 * 60 + 49))).toBeLessThan(15);
  });

  it("VDOT z wyniku (rachunek ze wzoru): 3 km 10:00 → 58,85; 15 km 50:00 → 66,04; HM 1:30:00 → 50,98", () => {
    expect(fitnessIndex(3, 600)!).toBeCloseTo(58.849, 2);
    expect(fitnessIndex(15, 3000)!).toBeCloseTo(66.04, 2);
    expect(fitnessIndex(DISTANCE_KM.hm, 5400)!).toBeCloseTo(50.977, 2);
  });
});

describe("Riegel z innymi dystansami i wykładnikiem", () => {
  it("10K 25:00 → maraton: 1500 × 4,2195^1,06 = 6900,3 s", () => {
    expect(riegel(1500, 10, 42.195)!).toBeCloseTo(6900.3, 0);
  });

  it("4000 s na 42,195 km przeliczone na 10 km: 4000 × (10/42,195)^1,06 = 869,5 s", () => {
    expect(riegel(4000, 42.195, 10)!).toBeCloseTo(869.53, 1);
  });

  it("mila (1,609344 km) 10:00 → 5 km: 600 × (5/1,609344)^1,06 = 1995,3 s", () => {
    expect(riegel(600, 1.609344, 5)!).toBeCloseTo(1995.32, 1);
  });

  it("własny wykładnik 1,15: 40:00 na 10 km → HM = 2400 × 2,10975^1,15 = 5663,4 s", () => {
    expect(riegel(2400, 10, 21.0975, 1.15)!).toBeCloseTo(5663.4, 0);
  });
});

describe("Cooper: dalsze punkty (Cooper 1968)", () => {
  it("2400 m → 42,37; 2800 m → 51,31 ml/kg/min", () => {
    expect(vo2maxCooper(2400)!).toBeCloseTo(42.3675, 2); // 1895,1 / 44,73
    expect(vo2maxCooper(2800)!).toBeCloseTo(51.3101, 2); // 2295,1 / 44,73
  });
});

describe("Karvonen: dalsze punkty", () => {
  it("HRmax 190, spoczynek 50 (rezerwa 140): granice 120/134/148/162/176", () => {
    // 50 + 0,5·140 = 120; 0,6 → 134; 0,7 → 148; 0,8 → 162; 0,9 → 176
    const zones = karvonenZones(190, 50)!;
    expect(zones.map((z) => z.min)).toEqual([120, 134, 148, 162, 176]);
    expect(zones.map((z) => z.max)).toEqual([133, 147, 161, 175, 190]);
  });

  it("HRmax 185, spoczynek 45 (rezerwa 140): granice 115/129/143/157/171", () => {
    const zones = karvonenZones(185, 45)!;
    expect(zones.map((z) => z.min)).toEqual([115, 129, 143, 157, 171]);
  });
});

describe("strefy tętna z HRmax: % HRmax z tabeli współczynników (stałe produktu)", () => {
  it("HRmax 200: E ≤ 150, L 144–160, Z2 156–170, Q 172–182, THM 176–184, T10K 180–190, T5K 186–194, I 182–192", () => {
    const byCode = Object.fromEntries(hrZonesFromHrmax(200).map((z) => [z.code, [z.min, z.max]]));
    expect(byCode).toEqual({
      E: [null, 150],
      L: [144, 160],
      Z2: [156, 170],
      Q: [172, 182],
      THM: [176, 184],
      T10K: [180, 190],
      T5K: [186, 194],
      I: [182, 192],
    });
  });
});

describe("Naismith (1892): 1 h na 5 km + 1 h na każde 600 m podejścia", () => {
  it("10 km i 600 m w górę → 2 h + 1 h = 3 h", () => {
    const r = naismithTime(10, 600)!;
    expect(r.distanceSeconds).toBeCloseTo(7200, 6);
    expect(r.ascentSeconds).toBeCloseTo(3600, 6);
    expect(r.totalSeconds).toBeCloseTo(10800, 6);
  });

  it("20 km i 1500 m → 4 h + 2,5 h = 6 h 30 min", () => {
    expect(naismithTime(20, 1500)!.totalSeconds).toBeCloseTo(23400, 6);
  });

  it("tylko dystans 5 km → 1 h; tylko 300 m podejścia → 30 min", () => {
    expect(naismithTime(5, 0)!.totalSeconds).toBeCloseTo(3600, 6);
    expect(naismithTime(0, 300)!.totalSeconds).toBeCloseTo(1800, 6);
  });

  it("własna prędkość 4 km/h: 12 km i 300 m → 3 h + 0,5 h", () => {
    expect(naismithTime(12, 300, 4)!.totalSeconds).toBeCloseTo(12600, 6);
  });
});

describe("tempo, czas, dystans (definicja: tempo = czas / dystans)", () => {
  it("10 km w 50:00 → 5:00/km, 12 km/h, 7,4565 mph", () => {
    const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm: 10, timeSeconds: 3000 })!;
    expect(r.paceSecPerKm).toBe(300);
    expect(r.speedKmh).toBe(12);
    expect(r.speedMph).toBeCloseTo(7.4565, 3);
  });

  it("czas: 21,0975 km w tempie 5:30/km = 6962,175 s", () => {
    expect(solvePaceTimeDistance({ solveFor: "time", distanceKm: 21.0975, paceSecPerKm: 330 })!.timeSeconds).toBeCloseTo(6962.175, 6);
  });

  it("dystans: 90 min w tempie 5:30/km = 5400 / 330 = 16,3636 km", () => {
    expect(solvePaceTimeDistance({ solveFor: "distance", timeSeconds: 5400, paceSecPerKm: 330 })!.distanceKm).toBeCloseTo(16.3636, 4);
  });

  it("km/h → tempo: 12 km/h = 300 s/km, 10 km/h = 360 s/km, 15 km/h = 240 s/km", () => {
    expect(paceFromSpeedKmh(12)).toBe(300);
    expect(paceFromSpeedKmh(10)).toBe(360);
    expect(paceFromSpeedKmh(15)).toBe(240);
  });
});

describe("międzyczasy (rachunek)", () => {
  it("10 km w 50:00 co 5 km → 1500 s i 3000 s", () => {
    expect(evenSplits(10, 3000, 5).map((s) => [s.distanceKm, s.elapsedSeconds])).toEqual([
      [5, 1500],
      [10, 3000],
    ]);
  });

  it("półmaraton co 5 km: ostatni międzyczas na 21,0975 km = czas końcowy", () => {
    const s = evenSplits(DISTANCE_KM.hm, 6000, 5);
    expect(s).toHaveLength(5);
    expect(s[4]!.distanceKm).toBeCloseTo(21.0975, 9);
    expect(s[4]!.elapsedSeconds).toBeCloseTo(6000, 6);
  });

  it("negatywny split 2 %, 10 km w 50:00: pół dystansu w 5·306 = 1530 s, meta 3000 s", () => {
    // średnie 300 s/km; pierwsza połowa 306 s/km, druga 294 s/km
    const s = negativeSplits(10, 3000, 5, 2);
    expect(s[0]!.elapsedSeconds).toBeCloseTo(1530, 6);
    expect(s[1]!.elapsedSeconds).toBeCloseTo(3000, 6);
  });
});

describe("czas netto, podejścia, zestawy odcinków, kadencja (rachunek)", () => {
  it("brutto 50:00, start po 45 s → netto 49:15 = 2955 s, tempo 295,5 s/km na 10 km", () => {
    const r = netGunTime(3000, 45, 10)!;
    expect(r.netSeconds).toBe(2955);
    expect(r.paceSecPerKm).toBeCloseTo(295.5, 9);
    expect(r.savedSeconds).toBe(45);
  });

  it("1000 m D+ w tempie 600 m/h → 6000 s; 300 m w 900 m/h → 1200 s", () => {
    expect(climbTime(1000, 600)).toBeCloseTo(6000, 6);
    expect(climbTime(300, 900)).toBeCloseTo(1200, 6);
  });

  it("6 × 400 m = 2,4 km; 8 × 1000 m = 8 km", () => {
    expect(intervalSetKm(6, 400)).toBeCloseTo(2.4, 9);
    expect(intervalSetKm(8, 1000)).toBe(8);
  });

  it("5:00/km i krok 1,0 m → 200 kroków/min; krok 1,25 m → 160; 1000 / 1,25 = 800 kroków na km", () => {
    expect(cadenceFromStep(300, 1)).toBeCloseTo(200, 9);
    expect(cadenceFromStep(300, 1.25)).toBeCloseTo(160, 9);
    expect(stepsPerKm(1.25)).toBeCloseTo(800, 9);
  });
});

describe("NEAT z kroków: 0,0005 kcal/krok/kg (stała produktu)", () => {
  it("10 000 kroków, 70 kg → 350 kcal; po odjęciu 3 000 kroków biegu → 245 kcal", () => {
    expect(neatFromSteps({ steps: 10000, weightKg: 70 })).toBeCloseTo(350, 9);
    expect(neatFromSteps({ steps: 10000, runSteps: 3000, weightKg: 70 })).toBeCloseTo(245, 9);
  });
});
