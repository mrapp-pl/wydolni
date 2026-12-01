import { describe, expect, it } from "vitest";
import { yearReview, type YearActivity } from "./year-review";

const act = (date: string, km: number, extra: Partial<YearActivity> = {}): YearActivity => ({
  date,
  run: true,
  distanceKm: km,
  durationS: km * 360,
  elevationGainM: null,
  source: "manual",
  ...extra,
});

// Przegląd #1033: previousMonthlyKm — miesiące rok wcześniej.
describe("yearReview.previousMonthlyKm (przegląd #1033)", () => {
  it("rozkłada km po miesiącach roku poprzedniego i zaokrągla do 0,1", () => {
    const r = yearReview([act("2025-01-31", 5.04), act("2025-01-01", 5.04), act("2025-12-31", 3), act("2026-02-02", 1)], 2026);
    expect(r.previousMonthlyKm).toHaveLength(12);
    expect(r.previousMonthlyKm![0]).toBe(10.1);
    expect(r.previousMonthlyKm![11]).toBe(3);
    expect(r.previousMonthlyKm!.slice(1, 11).every((v) => v === 0)).toBe(true);
  });
  it("suma miesięcy ≈ previousRunKm", () => {
    const r = yearReview([act("2025-03-03", 10), act("2025-07-07", 12.5), act("2026-01-01", 1)], 2026);
    const sum = r.previousMonthlyKm!.reduce((s, v) => s + v, 0);
    expect(sum).toBeCloseTo(r.previousRunKm!, 5);
  });
  it("nie liczy aktywności niebiegowych ani Stravy z poprzedniego roku", () => {
    const r = yearReview([act("2025-05-05", 20, { run: false }), act("2025-05-06", 15, { source: "strava" }), act("2026-01-01", 1)], 2026);
    expect(r.previousMonthlyKm).toBeNull();
    expect(r.previousRunKm).toBeNull();
  });
  it("Strava w poprzednim roku nie zawyża miesięcy, gdy są też ręczne biegi", () => {
    const r = yearReview([act("2025-05-05", 4), act("2025-05-06", 100, { source: "strava" })], 2026);
    expect(r.previousMonthlyKm![4]).toBe(4);
  });
  it("brak biegów w poprzednim roku, są w bieżącym → null, nie tablica zer", () => {
    expect(yearReview([act("2026-04-04", 5)], 2026).previousMonthlyKm).toBeNull();
  });
  it("ujemny dystans w poprzednim roku nie obniża miesiąca", () => {
    const r = yearReview([act("2025-02-01", 5), act("2025-02-02", -3)], 2026);
    expect(r.previousMonthlyKm![1]).toBe(5);
  });
  it("lata nie są mieszane: 2024 nie wpada do poprzedniego roku dla 2026", () => {
    const r = yearReview([act("2024-06-06", 50), act("2025-06-06", 7)], 2026);
    expect(r.previousMonthlyKm![5]).toBe(7);
  });
  it("granica roku: 2025-12-31 jest w poprzednim, 2026-01-01 w bieżącym", () => {
    const r = yearReview([act("2025-12-31", 9), act("2026-01-01", 4)], 2026);
    expect(r.previousMonthlyKm![11]).toBe(9);
    expect(r.previousMonthlyKm![0]).toBe(0);
    expect(r.bestMonth).toMatchObject({ month: 1, km: 4 });
  });
});
