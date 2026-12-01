import { describe, expect, it } from "vitest";
import {
  convertDistance,
  estimateHrmax,
  fromKm,
  KM_PER_MILE,
  lapsForDistance,
  lapTimeSeconds,
  paceInUnit,
  runKcalEstimate,
  speedKmh,
  speedMph,
  stepLengthM,
  toKm,
  vo2maxCooper,
} from "./calculators";
import {
  DISTANCE_KM,
  fitnessIndex,
  paceAtFitnessFraction,
  sustainableVo2Fraction,
  timeForFitnessIndex,
  vo2AtSpeed,
} from "./paces";
import { predictFromFormula, riegel } from "./predict";
import { karvonenZones } from "./zones";

// Testy regresji „złotych wartości”: oczekiwane liczby pochodzą z publicznych źródeł albo z ręcznego
// rachunku wzoru (nie z uruchomienia funkcji). Tolerancje wynikają z zaokrągleń w źródle.

describe("dystanse i jednostki (IAAF / definicja mili)", () => {
  it("dystanse oficjalne: półmaraton 21,0975 km, maraton 42,195 km", () => {
    expect(DISTANCE_KM.hm).toBe(21.0975);
    expect(DISTANCE_KM.marathon).toBe(42.195);
  });

  it("mila międzynarodowa = 1,609344 km (definicja 1959): maraton = 26,21875 mi", () => {
    expect(KM_PER_MILE).toBe(1.609344);
    // 42,195 / 1,609344 = 26,21875 (maraton = 26 mil 385 jardów)
    expect(fromKm(42.195, "mi")).toBeCloseTo(26.21875, 4);
    expect(toKm(10, "mi")).toBeCloseTo(16.09344, 9);
    expect(convertDistance(5, "km")!).toBeCloseTo(3.10686, 4); // 5 km ≈ 3,107 mi
  });

  it("tempo 5:00/km = 12 km/h = 8:02,3/mi = 7,4565 mph", () => {
    expect(speedKmh(300)).toBe(12);
    expect(paceInUnit(300, "mi")).toBeCloseTo(482.8032, 4); // 300 × 1,609344
    expect(speedMph(300)!).toBeCloseTo(12 / 1.609344, 9); // 7,45645
  });
});

describe("Riegel: T2 = T1 × (D2/D1)^1,06 (Riegel 1981)", () => {
  // Wartości policzone ręcznie niezależnie od kodu (tolerancja 0,1 s = zaokrąglenie rachunku).
  it("5K 20:00 → 10K 41:41,9 (1200 × 2^1,06)", () => {
    expect(riegel(1200, 5, 10)!).toBeCloseTo(2501.92, 1);
  });

  it("5K 20:00 → maraton ok. 3:11:49 (1200 × 8,439^1,06)", () => {
    // ln 8,439 = 2,13265; × 1,06 = 2,26061; exp = 9,5911 → 11 509 s
    expect(riegel(1200, 5, 42.195)!).toBeCloseTo(11509.3, 0);
  });

  it("10K 50:00 → HM 1:50:19 (3000 × 2,10975^1,06)", () => {
    expect(riegel(3000, 10, 21.0975)!).toBeCloseTo(6619.2, 0);
  });

  it("ten sam dystans zwraca ten sam czas; wynik w obie strony wraca do punktu wyjścia", () => {
    expect(riegel(1234, 8, 8)!).toBeCloseTo(1234, 9);
    const there = riegel(2400, 10, 42.195)!;
    expect(riegel(there, 42.195, 10)!).toBeCloseTo(2400, 6);
  });
});

describe("Daniels–Gilbert: tabela VDOT (Daniels, Running Formula)", () => {
  // Tabela Danielsa podaje czasy zaokrąglone do pełnych sekund i VDOT do 0,1, więc tolerancja VDOT ±0,1,
  // czasów ±5 s (5K, 10K) i ±10 s (HM, maraton; tabela liczy HM jako 21 097,5 m).
  it("VDOT z wyniku: 5K 20:00 → 49,8; 10K 40:00 → 51,9; maraton 3:00:00 → 53,5", () => {
    expect(Math.abs(fitnessIndex(5, 1200)! - 49.8)).toBeLessThan(0.1);
    expect(Math.abs(fitnessIndex(10, 2400)! - 51.9)).toBeLessThan(0.1);
    expect(Math.abs(fitnessIndex(42.195, 10800)! - 53.5)).toBeLessThan(0.1);
  });

  it("VDOT 60 → 5K 17:03, 10K 35:22, HM 1:18:08, maraton 2:43:25", () => {
    expect(Math.abs(timeForFitnessIndex(60, 5)! - (17 * 60 + 3))).toBeLessThan(5);
    expect(Math.abs(timeForFitnessIndex(60, 10)! - (35 * 60 + 22))).toBeLessThan(5);
    expect(Math.abs(timeForFitnessIndex(60, DISTANCE_KM.hm)! - (3600 + 18 * 60 + 8))).toBeLessThan(10);
    expect(Math.abs(timeForFitnessIndex(60, DISTANCE_KM.marathon)! - (2 * 3600 + 43 * 60 + 25))).toBeLessThan(10);
  });

  it("VDOT 50 → 5K 19:57, 10K 41:21 (tabela); prognoza wzorem z 5K 19:57 zgodna z 10K", () => {
    expect(Math.abs(timeForFitnessIndex(50, 5)! - 1197)).toBeLessThan(5);
    expect(Math.abs(timeForFitnessIndex(50, 10)! - 2481)).toBeLessThan(5);
    expect(Math.abs(predictFromFormula(1197, 5, 10)! - 2481)).toBeLessThan(5);
  });

  it("koszt tlenowy −4,6 + 0,182258·v + 0,000104·v² (Daniels–Gilbert 1979)", () => {
    // v = 250 m/min: −4,6 + 45,5645 + 6,5 = 47,4645
    expect(vo2AtSpeed(250)).toBeCloseTo(47.4645, 6);
    // v = 300 m/min: −4,6 + 54,6774 + 9,36 = 59,4374
    expect(vo2AtSpeed(300)).toBeCloseTo(59.4374, 6);
  });

  it("ułamek VO2max: dla t=0 suma współczynników 1,2883951; dla długich czasów → 0,8", () => {
    expect(sustainableVo2Fraction(0)).toBeCloseTo(0.8 + 0.1894393 + 0.2989558, 9);
    expect(sustainableVo2Fraction(100000)).toBeCloseTo(0.8, 9);
  });

  it("tempo interwału (100% VDOT) dla VDOT 50 ≈ 3:50/km, dla VDOT 60 ≈ 3:18/km", () => {
    // VDOT 50: v = 260,77 m/min z rozwiązania równania kwadratowego → 60000 / 260,77 = 230,1 s/km
    expect(paceAtFitnessFraction(50, 1)).toBeCloseTo(230.09, 1);
    // VDOT 60: v = 302,30 m/min → 198,5 s/km
    expect(paceAtFitnessFraction(60, 1)).toBeCloseTo(198.48, 1);
    // kontrola niezależna: koszt tlenowy przy takim tempie wraca do VDOT
    expect(vo2AtSpeed(60000 / 230.09)).toBeCloseTo(50, 2);
  });
});

describe("test Coopera: VO2max = (d − 504,9) / 44,73 (Cooper 1968)", () => {
  it("3000 m w 12 min → 55,78; 1600 m → 24,48 ml/kg/min", () => {
    expect(vo2maxCooper(3000)!).toBeCloseTo(55.78, 2); // 2495,1 / 44,73
    expect(vo2maxCooper(1600)!).toBeCloseTo(24.48, 2); // 1095,1 / 44,73
  });
});

describe("HRmax Tanaka: 208 − 0,7 × wiek (Tanaka, Monahan, Seals 2001)", () => {
  it("wiek 20 → 194, 30 → 187, 50 → 173, 60 → 166, 70 → 159", () => {
    expect(estimateHrmax(20)).toBe(194);
    expect(estimateHrmax(30)).toBe(187);
    expect(estimateHrmax(50)).toBe(173);
    expect(estimateHrmax(60)).toBe(166);
    expect(estimateHrmax(70)).toBe(159);
  });

  it("wynik .5 zaokrągla w górę: wiek 45 → 176,5 → 177", () => {
    expect(estimateHrmax(45)).toBe(177);
  });
});

describe("Karvonen: HR = HRrest + % × (HRmax − HRrest) (Karvonen 1957)", () => {
  it("HRmax 180, spoczynek 60 (rezerwa 120): granice 120/132/144/156/168", () => {
    const zones = karvonenZones(180, 60)!;
    expect(zones.map((z) => [z.min, z.max])).toEqual([
      [120, 131],
      [132, 143],
      [144, 155],
      [156, 167],
      [168, 180],
    ]);
    expect(zones.map((z) => [z.pctMin, z.pctMax])).toEqual([
      [50, 60],
      [60, 70],
      [70, 80],
      [80, 90],
      [90, 100],
    ]);
  });

  it("HRmax 200, spoczynek 50 (rezerwa 150): 70% = 155, 90% = 185", () => {
    const zones = karvonenZones(200, 50)!;
    expect(zones[2]!.min).toBe(155); // 50 + 0,7 × 150
    expect(zones[4]!.min).toBe(185); // 50 + 0,9 × 150
    expect(zones[4]!.max).toBe(200);
  });
});

describe("kalorie biegu: 0,9 kcal/kg/km (stała aplikacji; w literaturze ok. 0,9–1,05)", () => {
  // Stała 0,9 jest decyzją produktu (zgodna z dziennikiem żywienia); ręczny rachunek: masa × dystans × 0,9.
  it("60 kg × 5 km = 270 kcal; 50 kg × 10 km = 450 kcal", () => {
    expect(runKcalEstimate(60, 5)).toEqual({ kcal: 270, kcalPerKm: 54 });
    expect(runKcalEstimate(50, 10)).toEqual({ kcal: 450, kcalPerKm: 45 });
  });

  it("80 kg × półmaraton = 0,9 × 80 × 21,0975 = 1519 kcal", () => {
    expect(runKcalEstimate(80, DISTANCE_KM.hm)!.kcal).toBe(1519);
  });
});

describe("bieżnia 400 m i długość kroku (rachunek geometryczny)", () => {
  it("10 km = 25 okrążeń; okrążenie 400 m w tempie 5:00/km = 120 s", () => {
    expect(lapsForDistance(10, 400)).toBe(25);
    expect(lapTimeSeconds(300, 400)).toBe(120);
  });

  it("tempo 5:00/km przy kadencji 180 spm: 900 kroków na 5 min → 1,111 m na krok", () => {
    // 1 km w 300 s = 5 min; 180 kroków/min × 5 = 900 kroków; 1000 m / 900
    expect(stepLengthM(300, 180)!).toBeCloseTo(1.1111, 4);
  });
});
