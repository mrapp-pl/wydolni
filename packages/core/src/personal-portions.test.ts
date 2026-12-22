import { describe, expect, it } from "vitest";
import { portionChips, personalPortions, portionEventsFromMeals, portionGramsFor, rangeFor, type PortionEvent } from "./personal-portions";

const ev = (confirmedGrams: number, foodId = "rice", unit = "g"): PortionEvent => ({
  foodId,
  unit,
  estimatedGrams: 100,
  confirmedGrams,
});

describe("personalPortions", () => {
  it("returns nothing below 3 events and the default is used", () => {
    const p = personalPortions([ev(150), ev(160)]);
    expect(p).toEqual([]);
    expect(portionGramsFor(p, "rice", "g", 100)).toEqual({ grams: 100, personal: false });
    expect(rangeFor(p, "rice", "g")).toBeUndefined();
  });

  it("uses the median of confirmed grams from 3 events", () => {
    const p = personalPortions([ev(120), ev(180), ev(150)]);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ foodId: "rice", unit: "g", grams: 150, count: 3 });
    expect(portionGramsFor(p, "rice", "g", 100)).toEqual({ grams: 150, personal: true });
  });

  it("trims outliers", () => {
    const p = personalPortions([ev(150), ev(155), ev(145), ev(152), ev(900)]);
    expect(p[0]?.count).toBe(4);
    expect(p[0]?.grams).toBe(151);
  });

  it("gives a low/high range from the quartiles", () => {
    const p = personalPortions([ev(100), ev(120), ev(140), ev(160), ev(180)]);
    expect(rangeFor(p, "rice", "g")).toEqual({ low: 120, high: 160 });
  });

  it("ignores invalid events and keeps food/unit groups apart", () => {
    const p = personalPortions([
      ev(50, "egg", "piece"),
      ev(55, "egg", "piece"),
      ev(60, "egg", "piece"),
      ev(Number.NaN, "egg", "piece"),
      ev(-5, "egg", "piece"),
      ev(30, "egg", "g"),
    ]);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ foodId: "egg", unit: "piece", grams: 55, count: 3 });
  });

  it("is deterministic regardless of input order", () => {
    const events = [ev(10, "b"), ev(12, "b"), ev(11, "b"), ev(20, "a", "slice"), ev(21, "a", "slice"), ev(22, "a", "slice"), ev(30, "a", "g"), ev(31, "a", "g"), ev(32, "a", "g")];
    const a = personalPortions(events);
    const b = personalPortions([...events].reverse());
    expect(a).toEqual(b);
    expect(a.map((x) => `${x.foodId}/${x.unit}`)).toEqual(["a/g", "a/slice", "b/g"]);
  });

  it("does not mutate the input", () => {
    const events = [ev(3), ev(1), ev(2)];
    const copy = events.map((e) => ({ ...e }));
    personalPortions(events);
    expect(events).toEqual(copy);
  });
});

describe("portionEventsFromMeals", () => {
  it("keeps meals with a food and a positive weight, as grams events", () => {
    const events = portionEventsFromMeals([
      { food_id: "rice", grams: 150 },
      { food_id: null, grams: 100 },
      { food_id: "rice", grams: null },
      { food_id: "rice", grams: 0 },
      { food_id: "oats", grams: 60 },
    ]);
    expect(events.map((e) => [e.foodId, e.unit, e.confirmedGrams])).toEqual([
      ["rice", "g", 150],
      ["oats", "g", 60],
    ]);
  });

  it("feeds personalPortions: three logged amounts give a usual portion", () => {
    const p = personalPortions(portionEventsFromMeals([{ food_id: "rice", grams: 140 }, { food_id: "rice", grams: 160 }, { food_id: "rice", grams: 150 }]));
    expect(p[0]).toMatchObject({ foodId: "rice", grams: 150, low: 145, high: 155 });
  });
});

describe("portion chips", () => {
  const rice = (grams: number[]) => personalPortions(grams.map((g) => ev(g)));

  it("shows nothing below the minimum number of events", () => {
    expect(portionChips(rice([150, 150]), "rice", "g")).toEqual([]);
    expect(portionChips([], "rice", "g")).toEqual([]);
  });

  it("orders by frequency, returns at most 3 ascending, rounded to 5 g", () => {
    const p = rice([180, 180, 180, 150, 150, 152, 200, 120]);
    expect(portionChips(p, "rice", "g")).toEqual([150, 180, 200].filter((x) => [150, 180, 200].includes(x)));
    expect(portionChips(p, "rice", "g").length).toBeLessThanOrEqual(3);
  });

  it("collapses near-identical amounts into one chip", () => {
    expect(portionChips(rice([148, 150, 152]), "rice", "g")).toEqual([150]);
  });

  it("is empty for another food or unit", () => {
    const p = rice([100, 100, 100]);
    expect(portionChips(p, "oats", "g")).toEqual([]);
    expect(portionChips(p, "rice", "slice")).toEqual([]);
  });
});
