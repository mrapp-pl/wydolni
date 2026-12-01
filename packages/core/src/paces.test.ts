import { describe, expect, it } from "vitest";
import {
  fitnessIndex,
  paceAtFitnessFraction,
  speedAtVo2,
  t10kFromResult,
  thresholdPace,
  timeForFitnessIndex,
  trainingPaces,
  vo2AtSpeed,
  zonePace,
} from "./paces";
import { formatPace } from "./time";

const fmt = (r: { fast: number; slow: number }) => `${formatPace(r.fast)}–${formatPace(r.slow)}`;

describe("t10kFromResult", () => {
  it("10K 38:42 → 3:52/km", () => {
    expect(formatPace(t10kFromResult({ kind: "10k", timeSeconds: 2322 })!)).toBe("3:52");
  });

  it("5K × 1,04", () => {
    // 18:00 → 3:36/km × 1,04 = 3:44,6
    expect(t10kFromResult({ kind: "5k", timeSeconds: 1080 })).toBeCloseTo(224.64, 2);
  });

  it("HM ÷ 1,045", () => {
    // 1:25:00 na 21,0975 km → 241,7 s/km ÷ 1,045
    expect(t10kFromResult({ kind: "hm", timeSeconds: 5100 })).toBeCloseTo(5100 / 21.0975 / 1.045, 6);
  });

  it("test 30 min, początkujący +3%", () => {
    expect(t10kFromResult({ kind: "test30", distanceKm: 6 })).toBe(300);
    expect(t10kFromResult({ kind: "test30", distanceKm: 6, beginner: true })).toBeCloseTo(309, 6);
  });

  it("niepoprawne dane → null", () => {
    expect(t10kFromResult({ kind: "10k", timeSeconds: 0 })).toBeNull();
    expect(t10kFromResult({ kind: "test30", distanceKm: 0 })).toBeNull();
  });
});

describe("trainingPaces", () => {
  // T10K 3:52 (232,2 s/km) — wartości przeliczone ręcznie ze współczynników
  const paces = trainingPaces(232.2);

  it("strefy z T10K 3:52", () => {
    expect(fmt(paces.E)).toBe("5:02–5:48");
    expect(fmt(paces.L)).toBe("4:57–5:25");
    expect(fmt(paces.Z2)).toBe("4:34–4:55");
    expect(fmt(paces.Q)).toBe("4:04–4:11");
    expect(formatPace(paces.T10K.fast)).toBe("3:52");
    expect(formatPace(paces.T5K.fast)).toBe("3:43");
    expect(fmt(paces.I)).toBe("3:38–3:43");
    expect(fmt(paces.R)).toBe("3:29–3:36");
  });

  it("fast jest zawsze szybsze lub równe slow", () => {
    for (const range of Object.values(paces)) expect(range.fast).toBeLessThanOrEqual(range.slow);
  });

  it("THM to T10K × 1,045", () => {
    expect(zonePace(240, "THM").fast).toBeCloseTo(250.8, 6);
  });
});

describe("Daniels–Gilbert", () => {
  it("vo2AtSpeed i speedAtVo2 są odwrotne", () => {
    expect(speedAtVo2(vo2AtSpeed(250))).toBeCloseTo(250, 6);
  });

  it("5K 19:57 ≈ indeks 50 (tabela referencyjna Danielsa)", () => {
    expect(fitnessIndex(5, 19 * 60 + 57)).toBeCloseTo(50, 0);
  });

  it("czas z indeksu odtwarza wynik", () => {
    const index = fitnessIndex(10, 2322)!;
    expect(timeForFitnessIndex(index, 10)).toBeCloseTo(2322, 1);
  });

  it("indeks 50 → HM ok. 1:31:35, maraton ok. 3:10:49", () => {
    expect(Math.abs(timeForFitnessIndex(50, 21.0975)! - 5495)).toBeLessThan(30);
    expect(Math.abs(timeForFitnessIndex(50, 42.195)! - 11449)).toBeLessThan(60);
  });

  it("tempo progowe przy indeksie 50 ≈ 4:15/km", () => {
    expect(formatPace(paceAtFitnessFraction(50, 0.88))).toBe("4:15");
  });

  it("niepoprawne dane → null", () => {
    expect(fitnessIndex(0, 100)).toBeNull();
    expect(timeForFitnessIndex(-1, 10)).toBeNull();
  });
});

describe("thresholdPace", () => {
  it("badanie ma pierwszeństwo", () => {
    const r = thresholdPace({ t10k: 232.2, fitnessIndex: 54, lt2PaceSecPerKm: 245 });
    expect(r.source).toBe("lab");
    expect(r.pace.fast).toBe(245);
  });

  it("wzór przed współczynnikami i szybszy od nich", () => {
    const t10k = 232.2;
    const formula = thresholdPace({ t10k, fitnessIndex: fitnessIndex(10, 2322)! });
    const coeff = thresholdPace({ t10k });
    expect(formula.source).toBe("formula");
    expect(coeff.source).toBe("coefficients");
    // Daniels T zwykle 5–15 s/km szybciej od progu ze współczynników
    expect(coeff.pace.fast - formula.pace.fast).toBeGreaterThan(0);
    expect(coeff.pace.slow - formula.pace.fast).toBeLessThan(20);
  });
});
