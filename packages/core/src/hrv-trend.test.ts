import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { readiness, readinessBreakdown, readinessRuleView, readinessView } from "./readiness";
import { HRV_TREND, hrvTrend } from "./signal-baseline";
import { sampleSd } from "./stats";
import type { WellnessRow } from "./wellness";

const DAY = "2026-12-15";
// 60 dni przed oknem 7 dni: HRV na zmianę 54/66 (średnia 60, SD ≈ 6,05 → zakres 57–63), stałe tętno i sen.
function history(hrvLast7: (number | null)[] = [60, 60, 60, 60, 60, 60, 60], extra: Partial<WellnessRow> = {}): WellnessRow[] {
  const rows: WellnessRow[] = [];
  for (let i = 66; i >= 7; i--) rows.push({ day: addDays(DAY, -i), hrv_ms: i % 2 === 0 ? 54 : 66, resting_hr: 50, sleep_minutes: 450 });
  hrvLast7.forEach((hrv, k) => rows.push({ day: addDays(DAY, k - 6), hrv_ms: hrv, resting_hr: 50, sleep_minutes: 450, ...(k === 6 ? extra : {}) }));
  return rows;
}

describe("sampleSd", () => {
  it("odchylenie z próby", () => {
    expect(sampleSd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(sampleSd([5])).toBe(0);
  });
});

describe("hrvTrend", () => {
  it("za mało danych: mniej niż 4 z 7 dni albo mniej niż 21 dni zakresu", () => {
    expect(hrvTrend(history([null, null, null, null, 60, 60, 60]), DAY)).toEqual({ state: "insufficient", daysBelow: 0 });
    const short = history().filter((r) => r.day >= addDays(DAY, -26));
    expect(hrvTrend(short, DAY).state).toBe("insufficient");
    expect(HRV_TREND).toMatchObject({ days: 7, minDays: 4, bandDays: 60, minBandDays: 21, bandSd: 0.5 });
  });

  it("jeden niski poranek w zakresie nic nie zmienia", () => {
    const trend = hrvTrend(history([60, 61, 60, 61, 60, 61, 48]), DAY);
    expect(trend.state).toBe("within");
    expect(trend.daysBelow).toBe(0);
  });

  it("średnia poniżej zakresu i liczba dni z rzędu", () => {
    // dziś (60 + 6 × 50) / 7 ≈ 51; wczoraj i przedwczoraj też poniżej 57; trzy dni temu okno wraca do 57
    const trend = hrvTrend(history([60, 50, 50, 50, 50, 50, 50]), DAY);
    expect(trend).toMatchObject({ state: "below", mean7: 51, low: 57, high: 63, usual: 60 });
    expect(trend.daysBelow).toBe(3);
  });

  it("powrót do zakresu", () => {
    expect(hrvTrend(history([50, 50, 50, 62, 66, 66, 66]), DAY).state).toBe("within");
  });

  it("powyżej zakresu", () => {
    expect(hrvTrend(history([66, 66, 66, 66, 66, 66, 66]), DAY).state).toBe("above");
  });

  it("luki w danych: liczy tylko dni z pomiarem", () => {
    const trend = hrvTrend(history([null, 50, null, 50, null, 50, 50]), DAY);
    expect(trend).toMatchObject({ state: "below", mean7: 50 });
  });
});

describe("readiness z trendem HRV", () => {
  it("jeden niski poranek (w zakresie 7 dni) nie jest sygnałem", () => {
    const r = readiness(history([60, 61, 60, 61, 60, 61, 40]), DAY);
    expect(r?.reasons).not.toContain("HRV_LOW");
    expect(r?.verdict).toBe("normal");
  });

  it("średnia 7 dni poniżej zakresu jest sygnałem, choć dzisiejszy poranek jest w normie", () => {
    const view = readinessView(history([60, 52, 50, 50, 50, 50, 60]), DAY);
    expect(view.kind).toBe("ready");
    if (view.kind !== "ready") return;
    expect(view.reasons.map((r) => r.code)).toEqual(["HRV_LOW"]);
    expect(view.reasons[0]?.values).toEqual({ value: 53, baseline: 60 });
    expect(view.hrvTrend).toMatchObject({ state: "below", mean7: 53 });
  });

  it("samo HRV nigdy nie daje odpoczynku (ani spokojniej)", () => {
    const r = readiness(history([45, 45, 45, 45, 45, 45, 45]), DAY);
    expect(r?.reasons).toEqual(["HRV_LOW"]);
    expect(r?.verdict).toBe("normal");
  });

  it("HRV + tętno = spokojniej; trzy sygnały = odpoczynek", () => {
    expect(readiness(history([45, 45, 45, 45, 45, 45, 45], { resting_hr: 60 }), DAY)?.verdict).toBe("easy");
    const rest = readiness(history([45, 45, 45, 45, 45, 45, 45], { resting_hr: 60 }), DAY, {
      state: "overreaching",
      spike: false,
    } as never);
    expect(rest?.reasons).toEqual(["RHR_HIGH", "HRV_LOW", "LOAD_HIGH"]);
    expect(rest?.verdict).toBe("rest");
  });

  it("bez historii zostaje porównanie jednego dnia (bez trendu w widoku)", () => {
    const rows: WellnessRow[] = Array.from({ length: 10 }, (_, i) => ({ day: addDays(DAY, i - 10), hrv_ms: 60, resting_hr: 50 }));
    rows.push({ day: DAY, hrv_ms: 40, resting_hr: 50 });
    const view = readinessView(rows, DAY);
    expect(view.kind === "ready" && view.reasons.map((r) => r.code)).toEqual(["HRV_LOW"]);
    expect(view.kind === "ready" && view.hrvTrend).toBe(undefined);
  });
});

describe("„Jak to policzono” zgodne z werdyktem (review #2137)", () => {
  it("A: dziś niski poranek, średnia w zakresie → wiersz HRV ze średnią 7 dni, nie oznaczony", () => {
    const rows = history([60, 61, 60, 61, 60, 61, 40]);
    const hrv = readinessBreakdown(rows, DAY)?.find((r) => r.key === "hrv");
    expect(hrv).toMatchObject({ basis: "avg7", value: 58, baseline: 60, state: "ok" });
    expect(readinessRuleView(rows, DAY)?.signals).toBe(0);
  });

  it("B: dziś w normie, średnia 7 dni niska → wiersz oznaczony, ta sama „zwykła” wartość co w powodzie", () => {
    const rows = history([60, 52, 50, 50, 50, 50, 60]);
    const hrv = readinessBreakdown(rows, DAY)?.find((r) => r.key === "hrv");
    expect(hrv).toMatchObject({ basis: "avg7", value: 53, baseline: 60, state: "flagged" });
    const view = readinessView(rows, DAY);
    expect(view.kind === "ready" && view.reasons[0]?.values.baseline).toBe(hrv?.baseline);
    expect(readinessRuleView(rows, DAY)?.signals).toBe(1);
  });

  it("bez historii wiersz HRV zostaje dzisiejszy", () => {
    const rows: WellnessRow[] = [{ day: addDays(DAY, -1), hrv_ms: 60 }, { day: DAY, hrv_ms: 55 }];
    expect(readinessBreakdown(rows, DAY)?.find((r) => r.key === "hrv")?.basis).toBeUndefined();
  });
});

describe("minimalna szerokość zakresu (SD = 0)", () => {
  it("równe wpisy: spadek o 1 ms nie jest „poniżej”, wyraźny spadek jest", () => {
    const flat: WellnessRow[] = [];
    for (let i = 66; i >= 7; i--) flat.push({ day: addDays(DAY, -i), hrv_ms: 60 });
    const week = (v: number) => Array.from({ length: 7 }, (_, k) => ({ day: addDays(DAY, k - 6), hrv_ms: v }));
    expect(hrvTrend([...flat, ...week(59)], DAY)).toMatchObject({ state: "within", low: 57, high: 63 });
    expect(hrvTrend([...flat, ...week(55)], DAY).state).toBe("below");
  });
});
