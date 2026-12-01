import { describe, expect, it } from "vitest";
import { predictRace } from "./predict";
import { LONG_RUN_RACE_ALLOWANCE, longRunReadiness, type LongRunInput } from "./long-run-readiness";

const TODAY = "2026-12-01";
// 28 km w 2:50:00 (6:04/km) — długi bieg w oknie
const long: LongRunInput = { date: "2026-11-20", distanceKm: 28, durationS: 10_200, sport: "run" };
const expected = predictRace(long.durationS, long.distanceKm, 42.195)!.range;
const FAST = Math.round(expected.fast * (1 - LONG_RUN_RACE_ALLOWANCE));
const SLOW = Math.round(expected.slow);

describe("longRunReadiness (#1265)", () => {
  it("brak długich biegów → no_data, bez widełek i celu B", () => {
    const r = longRunReadiness([{ date: "2026-11-25", distanceKm: 12, durationS: 4000 }], 12_600, TODAY);
    expect(r).toEqual({ status: "no_data", range: null, basis: null, usedCount: 0, skippedPaused: 0, suggestedGoalB: null });
    expect(longRunReadiness([], 12_600, TODAY)?.status).toBe("no_data");
  });

  it("widełki: dolna krawędź skrócona o 3 %, górna = wolniejsza z metod; zawsze przedział", () => {
    const r = longRunReadiness([long], 99_999, TODAY)!;
    expect(r.range).toEqual({ fast: FAST, slow: SLOW });
    expect(r.range!.fast).toBeLessThan(r.range!.slow);
    expect(r.basis).toEqual({ date: "2026-11-20", distanceKm: 28, durationS: 10_200 });
  });

  it("trzy statusy: mieści się / ambitnie / poza zasięgiem", () => {
    expect(longRunReadiness([long], FAST, TODAY)!.status).toBe("fits");
    expect(longRunReadiness([long], FAST + 600, TODAY)!.status).toBe("fits");
    const ambitious = longRunReadiness([long], Math.floor(FAST * 0.97), TODAY)!;
    expect(ambitious.status).toBe("ambitious");
    expect(longRunReadiness([long], Math.ceil(FAST * 0.95), TODAY)!.status).toBe("ambitious"); // granica 5 % włącznie
    expect(longRunReadiness([long], Math.floor(FAST * 0.9), TODAY)!.status).toBe("out_of_reach");
  });

  it("cel B tylko poza „mieści się”: dolna krawędź w górę do 5 min", () => {
    expect(longRunReadiness([long], FAST, TODAY)!.suggestedGoalB).toBeNull();
    const r = longRunReadiness([long], Math.floor(FAST * 0.9), TODAY)!;
    expect(r.suggestedGoalB).toBe(Math.ceil(FAST / 300) * 300);
    expect(r.suggestedGoalB! % 300).toBe(0);
    expect(r.suggestedGoalB!).toBeGreaterThanOrEqual(FAST);
  });

  it("długi bieg = 25 km albo 2 h; krótszy odpada, 2 h przy wolnym tempie się liczy", () => {
    const twoHours: LongRunInput = { date: "2026-11-22", distanceKm: 18, durationS: 7200 };
    expect(longRunReadiness([twoHours], 99_999, TODAY)!.usedCount).toBe(1);
    expect(longRunReadiness([{ ...twoHours, durationS: 7199 }], 99_999, TODAY)!.status).toBe("no_data");
    expect(longRunReadiness([{ ...twoHours, distanceKm: 25, durationS: 6000 }], 99_999, TODAY)!.usedCount).toBe(1);
  });

  it("okno 6 tygodni: 41 dni wstecz wchodzi, 42 dni i przyszłość nie", () => {
    expect(longRunReadiness([{ ...long, date: "2026-10-21" }], 99_999, TODAY)!.usedCount).toBe(1);
    expect(longRunReadiness([{ ...long, date: "2026-10-20" }], 99_999, TODAY)!.status).toBe("no_data");
    expect(longRunReadiness([{ ...long, date: "2026-12-02" }], 99_999, TODAY)!.status).toBe("no_data");
  });

  it("biegi z długimi przerwami (czas całkowity > ruch +15 %) są pomijane i policzone", () => {
    const paused: LongRunInput = { ...long, elapsedS: Math.round(long.durationS * 1.3) };
    const r = longRunReadiness([paused], 99_999, TODAY)!;
    expect(r.status).toBe("no_data");
    expect(r.skippedPaused).toBe(1);
    const mild = longRunReadiness([{ ...long, elapsedS: Math.round(long.durationS * 1.1) }], 99_999, TODAY)!;
    expect(mild.usedCount).toBe(1);
    expect(mild.skippedPaused).toBe(0);
  });

  it("Strava, marsz i rower nie wchodzą do obliczeń", () => {
    expect(longRunReadiness([{ ...long, source: "strava" }], 99_999, TODAY)!.status).toBe("no_data");
    expect(longRunReadiness([{ ...long, sport: "hike" }], 99_999, TODAY)!.status).toBe("no_data");
    expect(longRunReadiness([{ ...long, sport: "other" }], 99_999, TODAY)!.status).toBe("no_data");
    expect(longRunReadiness([{ ...long, source: "manual" }], 99_999, TODAY)!.usedCount).toBe(1);
  });

  it("z kilku biegów bierze ten o najszybszej prognozie i liczy wszystkie użyte", () => {
    const faster: LongRunInput = { date: "2026-11-27", distanceKm: 30, durationS: 10_200 };
    const r = longRunReadiness([long, faster], 99_999, TODAY)!;
    expect(r.usedCount).toBe(2);
    expect(r.basis?.date).toBe("2026-11-27");
  });

  it("błędne wpisy (tempo spoza zakresu, zerowy czas) są pomijane; zły cel albo data → null", () => {
    expect(longRunReadiness([{ ...long, durationS: 3000 }], 99_999, TODAY)!.status).toBe("no_data"); // 1:47/km
    expect(longRunReadiness([{ ...long, durationS: 0 }], 99_999, TODAY)!.status).toBe("no_data");
    expect(longRunReadiness([long], 0, TODAY)).toBeNull();
    expect(longRunReadiness([long], Number.NaN, TODAY)).toBeNull();
    expect(longRunReadiness([long], 12_600, "wczoraj")).toBeNull();
  });
});
