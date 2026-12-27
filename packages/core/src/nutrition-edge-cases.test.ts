import { describe, expect, it } from "vitest";
import { nutritionCalendarMonth, calendarGridMove, type NutritionDayFacts } from "./nutrition-calendar";
import { personalPortions, portionEventsFromMeals, type PortionEvent } from "./personal-portions";
import { splitPlate } from "./plate-split";

/** Small deterministic PRNG (mulberry32) so generated inputs are reproducible without a dependency. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("splitPlate — generated inputs", () => {
  it("parts always sum to the rounded net weight, with no negatives", () => {
    const rand = rng(1234);
    for (let n = 0; n < 500; n++) {
      const count = 1 + Math.floor(rand() * 6);
      const items = Array.from({ length: count }, (_, i) => ({ foodId: `f${i}`, proportion: rand() < 0.15 ? 0 : rand() * 100 }));
      const total = rand() * 1500;
      const tare = rand() < 0.5 ? rand() * 400 : 0;
      const r = splitPlate(total, items, { tareGrams: tare });
      const sum = r.items.reduce((a, b) => a + b.grams, 0);
      expect(r.items.every((i) => Number.isInteger(i.grams) && i.grams >= 0)).toBe(true);
      if (r.warning === undefined || r.warning === "min_not_met") {
        expect(Math.abs(sum - r.netGrams)).toBeLessThanOrEqual(1);
        expect(sum).toBe(r.netGrams);
      }
      // zero-proportion items never get grams
      items.forEach((it, i) => {
        if (it.proportion === 0) expect(r.items[i]!.grams).toBe(0);
      });
    }
  });

  it("is invariant to the scale of proportions", () => {
    const base = [{ foodId: "a", proportion: 3 }, { foodId: "b", proportion: 5 }, { foodId: "c", proportion: 2 }];
    const scaled = base.map((i) => ({ ...i, proportion: i.proportion * 1000 }));
    expect(splitPlate(487, scaled).items).toEqual(splitPlate(487, base).items);
  });
});

describe("splitPlate — invalid input", () => {
  const one = [{ foodId: "a", proportion: 1 }];
  it.each([NaN, Infinity, -Infinity, -1])("flags an invalid total (%s)", (total) => {
    const r = splitPlate(total, one);
    expect(r.warning).toBe("invalid_total");
    expect(r.items[0]!.grams).toBe(0);
    expect(r.netGrams).toBe(0);
  });

  it("treats a zero total as not above tare", () => {
    expect(splitPlate(0, one).warning).toBe("total_not_above_tare");
  });

  it("ignores negative and non-finite proportions", () => {
    const r = splitPlate(300, [
      { foodId: "a", proportion: -5 },
      { foodId: "b", proportion: NaN },
      { foodId: "c", proportion: Infinity },
      { foodId: "d", proportion: 1 },
    ]);
    expect(r.items.map((i) => i.grams)).toEqual([0, 0, 0, 300]);
  });

  it("reports no_proportions for an empty list and keeps the net weight", () => {
    const r = splitPlate(300, []);
    expect(r.items).toEqual([]);
    expect(r.warning).toBe("no_proportions");
    expect(r.netGrams).toBe(300);
  });

  it("ignores a non-finite tare", () => {
    expect(splitPlate(200, one, { tareGrams: NaN }).netGrams).toBe(200);
  });

  it("proportions that do not sum to 1 are normalised", () => {
    const r = splitPlate(100, [{ foodId: "a", proportion: 0.2 }, { foodId: "b", proportion: 0.2 }]);
    expect(r.items.map((i) => i.grams)).toEqual([50, 50]);
  });
});

describe("personalPortions — few or odd corrections", () => {
  const ev = (g: number, extra: Partial<PortionEvent> = {}): PortionEvent => ({ foodId: "bread", unit: "slice", estimatedGrams: 30, confirmedGrams: g, ...extra });

  it("returns nothing for fewer than the minimum number of events", () => {
    expect(personalPortions([ev(30), ev(32)])).toEqual([]);
    expect(personalPortions([])).toEqual([]);
  });

  it("ignores invalid events when counting", () => {
    expect(personalPortions([ev(30), ev(NaN), ev(-5), ev(0), ev(31), ev(Infinity)])).toEqual([]);
  });

  it("works with exactly the minimum and identical values", () => {
    expect(personalPortions([ev(40), ev(40), ev(40)])).toEqual([{ foodId: "bread", unit: "slice", grams: 40, low: 40, high: 40, count: 3, chips: [40] }]);
  });

  it("drops a single wild outlier but keeps the rest", () => {
    const [p] = personalPortions([ev(30), ev(31), ev(29), ev(30), ev(400)]);
    expect(p?.count).toBe(4);
    expect(p?.grams).toBeGreaterThanOrEqual(29);
    expect(p?.grams).toBeLessThanOrEqual(31);
  });

  it("keeps different units of one food apart and sorts deterministically", () => {
    const events = [...[10, 11, 12].map((g) => ev(g, { unit: "piece" })), ...[30, 31, 32].map((g) => ev(g, { unit: "g" }))];
    expect(personalPortions(events).map((p) => p.unit)).toEqual(["g", "piece"]);
  });

  it("does not mutate the input events", () => {
    const events = [ev(33), ev(31), ev(32)];
    const copy = events.map((e) => ({ ...e }));
    personalPortions(events);
    expect(events).toEqual(copy);
  });

  it("learns from logged meals and skips rows without a food or weight", () => {
    const events = portionEventsFromMeals([
      { food_id: "oats", grams: 50 },
      { food_id: null, grams: 50 },
      { food_id: "oats", grams: null },
      { food_id: "oats", grams: 0 },
      { food_id: "oats", grams: NaN },
    ]);
    expect(events).toHaveLength(1);
  });
});

describe("nutrition calendar — date edges", () => {
  const cells = (date: string) => nutritionCalendarMonth(date, new Map()).weeks.flat().map((c) => c.date);

  it("handles a leap-day month (Feb 2028)", () => {
    const days = cells("2028-02-10");
    expect(days).toContain("2028-02-29");
    expect(days.filter((d) => d.startsWith("2028-02"))).toHaveLength(29);
    expect(new Set(days).size).toBe(days.length);
  });

  it("does not leap in a non-leap year (Feb 2027)", () => {
    expect(cells("2027-02-10").filter((d) => d.startsWith("2027-02"))).toHaveLength(28);
  });

  it("has consecutive days across the DST changes in Europe/Warsaw (2026-03-29, 2026-10-25)", () => {
    for (const date of ["2026-03-15", "2026-10-15"]) {
      const days = cells(date);
      for (let i = 1; i < days.length; i++) {
        const gap = (Date.parse(`${days[i]}T00:00:00Z`) - Date.parse(`${days[i - 1]}T00:00:00Z`)) / 86400000;
        expect(gap).toBe(1);
      }
    }
  });

  it("handles the year boundary", () => {
    const dec = cells("2026-12-31");
    expect(dec).toContain("2026-12-31");
    expect(calendarGridMove("2026-12-31", "ArrowRight")).toBe("2027-01-01");
    expect(calendarGridMove("2027-01-01", "ArrowLeft")).toBe("2026-12-31");
  });

  it("clamps PageDown from Jan 31 to the end of February, including leap years", () => {
    expect(calendarGridMove("2027-01-31", "PageDown")).toBe("2027-02-28");
    expect(calendarGridMove("2028-01-31", "PageDown")).toBe("2028-02-29");
    expect(calendarGridMove("2028-03-31", "PageUp")).toBe("2028-02-29");
  });

  it("rejects malformed dates", () => {
    expect(() => nutritionCalendarMonth("2026-13-01", new Map())).toThrow();
    expect(() => calendarGridMove("nope", "Home")).toThrow();
  });

  it("treats negative, NaN and zero-meal days as not logged and keeps the summary clean", () => {
    const f = (eatenKcal: number, mealCount = 2): NutritionDayFacts => ({ eatenKcal, mealCount, targetKcal: 2000 });
    const m = nutritionCalendarMonth(
      "2026-12-01",
      new Map([
        ["2026-12-01", f(-100)],
        ["2026-12-02", f(NaN)],
        ["2026-12-03", f(1800, 0)],
        ["2026-12-04", f(2000)],
      ]),
    );
    expect(m.summary).toEqual({ loggedDays: 1, onTargetDays: 1, averageKcal: 2000, partialDays: 0, keyDays: { met: 0, total: 0 } });
  });
});
