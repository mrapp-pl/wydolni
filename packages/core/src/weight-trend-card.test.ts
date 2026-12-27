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

describe("weightTrendCard — messy logs", () => {
  it("sparse log (a weigh-in every 4 days) stays thin and shows no numbers", () => {
    const c = weightTrendCard({ days: days(28, (i) => (i % 4 === 0 ? 82 - i * 0.05 : null)), today: TODAY, targetKg: 78 });
    expect(c.status).toBe("thin");
    expect(c.trendKg).toBeNull();
    expect(c.weeklyChangeKg).toBeNull();
    expect(c.energy).toBeNull();
    expect(c.forecast).toEqual({ kind: "none" });
  });

  it("two weigh-ins on one day do not fake a longer history", () => {
    const rows = [0, 1, 2, 3].flatMap((i) => [
      { day: addDays(TODAY, -i), weightKg: 80, intakeKcal: 2200 },
      { day: addDays(TODAY, -i), weightKg: 80.4, intakeKcal: 2200 },
    ]);
    const c = weightTrendCard({ days: rows, today: TODAY });
    expect(c.status).toBe("thin");
    expect(c.weeklyChangeKg).toBeNull();
  });

  it("out-of-order entries give the same card", () => {
    const rows = days(28, (i) => 82 - i * 0.05);
    expect(weightTrendCard({ days: [...rows].reverse(), today: TODAY, targetKg: 78 })).toEqual(weightTrendCard({ days: rows, today: TODAY, targetKg: 78 }));
  });

  it("future entries do not change the card", () => {
    const rows = days(28, (i) => 82 - i * 0.05);
    const future = [{ day: addDays(TODAY, 2), weightKg: 120, intakeKcal: 9000 }];
    expect(weightTrendCard({ days: [...rows, ...future], today: TODAY, targetKg: 78 })).toEqual(weightTrendCard({ days: rows, today: TODAY, targetKg: 78 }));
  });

  it("one +3 kg water spike keeps a descending trend descending", () => {
    const c = weightTrendCard({ days: days(28, (i) => 82 - i * 0.05 + (i === 20 ? 3 : 0)), today: TODAY, targetKg: 78 });
    expect(c.status).toBe("ready");
    expect(c.weeklyChangeKg as number).toBeLessThan(0);
  });

  it("a long flat period with noise reports a flat forecast, not a date", () => {
    const c = weightTrendCard({ days: days(56, (i) => 80 + (i % 2 === 0 ? 0.2 : -0.2)), today: TODAY, targetKg: 75 });
    expect(c.status).toBe("ready");
    expect(c.forecast).toEqual({ kind: "flat" });
  });

  it("non-finite target is ignored", () => {
    expect(weightTrendCard({ days: days(28, (i) => 82 - i * 0.05), today: TODAY, targetKg: Number.NaN }).forecast).toEqual({ kind: "none" });
  });

  it("weight logged but no intake and no formula: trend shown, no energy sentence", () => {
    const c = weightTrendCard({ days: days(28, (i) => 82 - i * 0.05, null), today: TODAY });
    expect(c.status).toBe("ready");
    expect(c.energy).toBeNull();
  });
});

describe("open day", () => {
  it("a breakfast logged this morning does not lower the energy need", () => {
    const all = days(28, (i) => 82 - i * 0.05);
    const morning = all.map((d) => (d.day === TODAY ? { ...d, intakeKcal: 300 } : d));
    const closed = all.map((d) => (d.day === TODAY ? { ...d, intakeKcal: null } : d));
    expect(weightTrendCard({ days: morning, today: TODAY }).energy).toEqual(weightTrendCard({ days: closed, today: TODAY }).energy);
  });
});
