import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { weightTrendCard } from "./weight-trend-card";

const TODAY = "2026-12-05";

function days(n: number, f: (i: number) => number | null, intake: number | null = 2200) {
  return Array.from({ length: n }, (_, i) => ({ day: addDays(TODAY, -(n - 1 - i)), weightKg: f(i), intakeKcal: intake }));
}

describe("weightTrendCard", () => {
  it("0 dni danych: pusty stan", () => {
    const c = weightTrendCard({ days: [], today: TODAY });
    expect(c.status).toBe("thin");
    expect(c.trendKg).toBeNull();
    expect(c.forecast).toEqual({ kind: "none" });
    expect(c.missing.weighIns).toBeGreaterThan(0);
  });

  it("3 dni danych: za mało na trend", () => {
    const c = weightTrendCard({ days: days(3, (i) => 80 - i * 0.1), today: TODAY });
    expect(c.status).toBe("thin");
    expect(c.weeklyChangeKg).toBeNull();
    expect(c.energy).toBeNull();
    expect(c.missing.weighIns).toBe(5);
  });

  it("28 dni spadku: trend, tygodniowa zmiana, zapotrzebowanie i data celu", () => {
    const c = weightTrendCard({ days: days(28, (i) => 82 - i * 0.05), today: TODAY, targetKg: 78 });
    expect(c.status).toBe("ready");
    expect(c.weeklyChangeKg).toBeCloseTo(-0.35, 2);
    expect(c.energy?.kcal).toBeGreaterThan(2200);
    expect(c.forecast.kind).toBe("date");
    if (c.forecast.kind === "date") expect(c.forecast.date > TODAY).toBe(true);
  });

  it("bez celu — bez prognozy", () => {
    expect(weightTrendCard({ days: days(28, (i) => 82 - i * 0.05), today: TODAY }).forecast).toEqual({ kind: "none" });
  });

  it("płaski trend", () => {
    expect(weightTrendCard({ days: days(28, () => 80), today: TODAY, targetKg: 75 }).forecast).toEqual({ kind: "flat" });
  });

  it("trend w złą stronę", () => {
    expect(weightTrendCard({ days: days(28, (i) => 80 + i * 0.05), today: TODAY, targetKg: 75 }).forecast).toEqual({ kind: "away" });
  });

  it("cel osiągnięty", () => {
    expect(weightTrendCard({ days: days(28, () => 80), today: TODAY, targetKg: 80.02 }).forecast).toEqual({ kind: "reached" });
  });

  it("zbyt daleka prognoza", () => {
    expect(weightTrendCard({ days: days(28, (i) => 80 - i * 0.01), today: TODAY, targetKg: 50 }).forecast).toEqual({ kind: "toofar" });
  });

  it("bez dziennika żywienia: bez zdania o zapotrzebowaniu", () => {
    const c = weightTrendCard({ days: days(28, (i) => 82 - i * 0.05, null), today: TODAY, formulaTdee: 2400 });
    expect(c.status).toBe("ready");
    expect(c.energy).toBeNull();
  });
});
