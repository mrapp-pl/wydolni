import { describe, expect, it } from "vitest";
import { foodUsageCounts, isFrequentFood, matchTier, rankFoodResults } from "./food-search-rank";

const f = (id: string, name: string, brand: string | null = null) => ({ id, name, brand });

describe("matchTier", () => {
  it("exact < prefix < word prefix < contains, ignoring case and Polish letters", () => {
    expect(matchTier(f("a", "Owsianka"), "owsianka")).toBe(0);
    expect(matchTier(f("a", "Owsianka z jabłkiem"), "owsi")).toBe(1);
    expect(matchTier(f("a", "Płatki owsiane"), "owsi")).toBe(2);
    expect(matchTier(f("a", "Chleb żytni"), "zyt")).toBe(2);
    expect(matchTier(f("a", "Musli", "Owsiane Co"), "owsi")).toBe(3);
  });
});

describe("rankFoodResults (#2164)", () => {
  const results = [f("1", "Chleb graham"), f("2", "Chleb"), f("3", "Chleb żytni"), f("4", "Bułka z chlebem")];

  it("no usage → order unchanged", () => {
    expect(rankFoodResults(results, new Map(), "chleb").map((r) => r.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("a frequent food never jumps above a better text match", () => {
    const usage = new Map([["4", 30]]); // logged a lot, but only a word-prefix match
    expect(rankFoodResults(results, usage, "chleb").map((r) => r.id)).toEqual(["2", "1", "3", "4"]);
  });

  it("ties (same tier) are broken by usage, then by the incoming order", () => {
    const usage = new Map([["3", 5], ["1", 2]]);
    expect(rankFoodResults(results, usage, "chleb").map((r) => r.id)).toEqual(["2", "3", "1", "4"]);
  });

  it("does not mutate the input", () => {
    const copy = [...results];
    rankFoodResults(results, new Map([["3", 5]]), "chleb");
    expect(results).toEqual(copy);
  });
});

describe("usage and the 'Często' label", () => {
  const meals = [
    { day: "2026-12-10", food_id: "a" },
    { day: "2026-12-11", food_id: "a" },
    { day: "2026-12-12", food_id: "a" },
    { day: "2026-10-01", food_id: "a" }, // outside the window
    { day: "2026-12-12", food_id: "b" },
    { day: "2026-12-12", food_id: null },
    { day: "2026-12-20", food_id: "b" }, // after the day
  ];
  it("counts meals per food inside the window", () => {
    const usage = foodUsageCounts(meals, "2026-10-17", "2026-12-15");
    expect([...usage.entries()]).toEqual([["a", 3], ["b", 1]]);
    expect(isFrequentFood("a", usage)).toBe(true);
    expect(isFrequentFood("b", usage)).toBe(false);
    expect(isFrequentFood("x", usage)).toBe(false);
  });
});
