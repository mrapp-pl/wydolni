import { describe, expect, it } from "vitest";
import {
  applyTemplate,
  copyDay,
  copyMeal,
  copyOverlap,
  copyPreview,
  copySourceDays,
  defaultCopySource,
  copyYesterday,
  fitsOwnFoods,
  fitsRemaining,
  parseMealTemplate,
  planRangeCopy,
  rankFoods,
  templateFromEntries,
  type FoodLogEntry,
} from "./food-log";

function e(day: string, mealType: string, name: string, extra: Partial<FoodLogEntry> = {}): FoodLogEntry {
  return { day, mealType, foodId: name, name, grams: 100, kcal: 100, ...extra };
}

describe("rankFoods", () => {
  const today = "2026-12-05";
  it("ranks frequency over a single recent entry", () => {
    const entries = [
      e("2026-12-01", "breakfast", "owsianka"),
      e("2026-12-02", "breakfast", "owsianka"),
      e("2026-12-03", "breakfast", "owsianka"),
      e("2026-12-04", "breakfast", "pizza"),
    ];
    expect(rankFoods(entries, { today }).map((r) => r.name)).toEqual(["owsianka", "pizza"]);
  });
  it("lets recency beat frequency when the old entries are far back", () => {
    const entries = [
      e("2026-06-01", "lunch", "stare"),
      e("2026-06-02", "lunch", "stare"),
      e("2026-12-04", "lunch", "nowe"),
    ];
    expect(rankFoods(entries, { today })[0]!.name).toBe("nowe");
  });
  it("boosts the matching meal type, by hour or explicitly", () => {
    const entries = [e("2026-12-04", "dinner", "makaron"), e("2026-12-04", "breakfast", "jajka")];
    expect(rankFoods(entries, { today, hour: 8 })[0]!.name).toBe("jajka");
    expect(rankFoods(entries, { today, hour: 18 })[0]!.name).toBe("makaron");
    expect(rankFoods(entries, { today, mealType: "dinner", hour: 8 })[0]!.name).toBe("makaron");
  });
  it("breaks ties by last day, count, then name; stays stable", () => {
    const entries = [e("2026-12-04", "snack", "b"), e("2026-12-04", "snack", "a"), e("2026-12-04", "snack", "c")];
    const names = rankFoods(entries, { today }).map((r) => r.name);
    expect(names).toEqual(["a", "b", "c"]);
    expect(rankFoods([...entries].reverse(), { today }).map((r) => r.name)).toEqual(names);
  });
  it("groups name-only entries, reports median grams, respects limit and future dates", () => {
    const entries = [
      e("2026-12-04", "snack", "Jabłko", { foodId: null, grams: 150 }),
      e("2026-12-03", "snack", "jabłko", { foodId: null, grams: 200 }),
      e("2026-12-06", "snack", "banan", { grams: null }),
    ];
    const r = rankFoods(entries, { today, limit: 1 });
    expect(r).toHaveLength(1);
    const all = rankFoods(entries, { today });
    expect(all.find((x) => x.name.toLowerCase() === "jabłko")).toMatchObject({ count: 2, typicalGrams: 175 });
    expect(all.find((x) => x.name === "banan")!.typicalGrams).toBeNull();
  });
  it("handles empty input and skips blank names", () => {
    expect(rankFoods([], { today })).toEqual([]);
    expect(rankFoods([e("2026-12-04", "snack", "  ")], { today })).toEqual([]);
  });
});

describe("copy", () => {
  const entries = [
    e("2026-12-04", "breakfast", "owsianka"),
    e("2026-12-04", "breakfast", "banan"),
    e("2026-12-04", "dinner", "ryż"),
    e("2026-12-03", "dinner", "makaron"),
  ];
  it("copies a whole day onto another without sharing objects", () => {
    const out = copyDay(entries, "2026-12-04", "2026-12-05");
    expect(out).toHaveLength(3);
    expect(out.every((x) => x.day === "2026-12-05")).toBe(true);
    expect(out[0]).not.toBe(entries[0]);
    expect(out[0]!.kcal).toBe(100);
    expect(entries[0]!.day).toBe("2026-12-04");
  });
  it("returns an empty list for an empty day", () => {
    expect(copyDay(entries, "2026-01-01", "2026-12-05")).toEqual([]);
    expect(copyYesterday([], "2026-12-05")).toEqual([]);
  });
  it("copies yesterday across a month boundary", () => {
    const out = copyYesterday([e("2026-11-30", "lunch", "zupa")], "2026-12-01");
    expect(out).toEqual([expect.objectContaining({ day: "2026-12-01", name: "zupa" })]);
  });
  it("copies one meal type, optionally under another type", () => {
    const same = copyMeal(entries, { day: "2026-12-04", mealType: "breakfast" }, { day: "2026-12-05" });
    expect(same.map((x) => x.name)).toEqual(["owsianka", "banan"]);
    const moved = copyMeal(entries, { day: "2026-12-04", mealType: "dinner" }, { day: "2026-12-05", mealType: "lunch" });
    expect(moved).toEqual([expect.objectContaining({ name: "ryż", mealType: "lunch" })]);
    expect(copyMeal(entries, { day: "2026-12-04", mealType: "snack" }, { day: "2026-12-05" })).toEqual([]);
  });
});

describe("meal templates", () => {
  it("builds a template from entries and applies it", () => {
    const t = templateFromEntries(" Śniadanie ", "breakfast", [e("2026-12-04", "breakfast", "owsianka", { grams: 60, kcal: 220 })]);
    expect(t.name).toBe("Śniadanie");
    expect(t.items[0]).not.toHaveProperty("day");
    const applied = applyTemplate(t, "2026-12-05");
    expect(applied).toEqual([expect.objectContaining({ day: "2026-12-05", mealType: "breakfast", grams: 60, kcal: 220 })]);
    expect(applyTemplate(t, "2026-12-05", "snack")[0]!.mealType).toBe("snack");
    expect(applyTemplate({ ...t, mealType: null }, "2026-12-05")[0]!.mealType).toBe("snack");
  });
  it("round-trips through parseMealTemplate", () => {
    const t = templateFromEntries("x", null, [e("2026-12-04", "lunch", "zupa", { proteinG: 5 })]);
    const parsed = parseMealTemplate(JSON.parse(JSON.stringify(t)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.template.items[0]!.proteinG).toBe(5);
  });
  it("rejects invalid templates without throwing", () => {
    const good = { name: "a", mealType: "lunch", items: [{ name: "x", kcal: 10 }] };
    expect(parseMealTemplate(good).ok).toBe(true);
    for (const bad of [
      null,
      "x",
      { ...good, name: " " },
      { ...good, name: "n".repeat(81) },
      { ...good, items: [] },
      { ...good, items: "x" },
      { ...good, mealType: 5 },
      { ...good, items: [{ name: "x" }] },
      { ...good, items: [{ name: "x", kcal: -1 }] },
      { ...good, items: [{ name: "x", kcal: Number.NaN }] },
      { ...good, items: [{ name: "x", kcal: 1, grams: "100" }] },
      { ...good, items: [{ name: "x", kcal: 1, proteinG: -2 }] },
      { ...good, items: [null] },
      { ...good, items: Array.from({ length: 51 }, () => ({ name: "x", kcal: 1 })) },
    ]) {
      expect(parseMealTemplate(bad).ok).toBe(false);
    }
  });
});

describe("copy to a later day", () => {
  it("copies forward with grams and macros kept, leaving the target day's entries to the caller (append only)", () => {
    const entries = [
      e("2026-12-07", "lunch", "rice", { grams: 180, kcal: 230, proteinG: 4, carbsG: 50, fatG: 1 }),
      e("2026-12-08", "lunch", "soup"),
    ];
    const out = copyDay(entries, "2026-12-07", "2026-12-08");
    expect(out).toEqual([e("2026-12-08", "lunch", "rice", { grams: 180, kcal: 230, proteinG: 4, carbsG: 50, fatG: 1 })]);
    expect(entries).toHaveLength(2);
    expect(entries[0]?.day).toBe("2026-12-07");
  });

  it("copies a single meal type to another day", () => {
    const entries = [e("2026-12-07", "lunch", "rice"), e("2026-12-07", "dinner", "pasta")];
    expect(copyMeal(entries, { day: "2026-12-07", mealType: "dinner" }, { day: "2026-12-09" }).map((x) => x.name)).toEqual(["pasta"]);
  });
});

describe("fitsRemaining", () => {
  const today = "2026-12-05";
  const many = (name: string, kcal: number, protein: number, n = 3) =>
    Array.from({ length: n }, (_, i) => e(`2026-12-0${i + 1}`, "dinner", name, { kcal, proteinG: protein }));

  it("returns nothing without history", () => {
    expect(fitsRemaining([], { kcal: 800, proteinG: 40 }, { today })).toEqual([]);
  });
  it("returns nothing when the remainder is not meaningful", () => {
    expect(fitsRemaining(many("jogurt", 90, 8), { kcal: 60 }, { today })).toEqual([]);
  });
  it("ignores foods with fewer than 3 own entries", () => {
    expect(fitsRemaining(many("rzadkie", 200, 10, 2), { kcal: 800 }, { today })).toEqual([]);
  });
  it("never suggests a portion above the remaining kcal", () => {
    const entries = [...many("pizza", 900, 30), ...many("jogurt", 150, 8)];
    expect(fitsRemaining(entries, { kcal: 400 }, { today }).map((i) => i.name)).toEqual(["jogurt"]);
  });
  it("puts protein-bringing foods first while protein is missing", () => {
    const entries = [...many("jablko", 80, 0), ...many("twarog", 150, 25), ...many("skyr", 120, 20)];
    const names = fitsRemaining(entries, { kcal: 500, proteinG: 40 }, { today }).map((i) => i.name);
    expect(names.slice(0, 2).sort()).toEqual(["skyr", "twarog"]);
    expect(names[2]).toBe("jablko");
  });
  it("respects the limit", () => {
    const entries = [...many("a", 100, 1), ...many("b", 100, 1), ...many("c", 100, 1), ...many("d", 100, 1)];
    expect(fitsRemaining(entries, { kcal: 500 }, { today, limit: 2 })).toHaveLength(2);
  });
});

describe("copy from any earlier day", () => {
  const e = (day: string, mealType: string, name: string, kcal = 100, grams: number | null = 100): FoodLogEntry => ({ day, mealType, foodId: null, name, grams, kcal });
  const log = [
    e("2026-12-07", "breakfast", "Oats"),
    e("2026-12-06", "lunch", "Rice"),
    e("2026-12-04", "breakfast", "Egg"),
    e("2026-12-04", "dinner", "Pasta"),
    e("2026-12-04", "dinner", "Salad"),
    e("2026-09-01", "lunch", "Too old"),
    e("2026-12-08", "lunch", "Future"),
  ];

  it("lists only earlier days with meals, newest first, within the window", () => {
    const days = copySourceDays(log, "2026-12-07");
    expect(days.map((d) => d.day)).toEqual(["2026-12-06", "2026-12-04"]);
    expect(days[1]).toEqual({ day: "2026-12-04", count: 3, mealTypes: ["breakfast", "dinner"], kcal: 300 });
  });

  it("honours the limit and returns nothing for an empty log", () => {
    expect(copySourceDays(log, "2026-12-07", 1)).toHaveLength(1);
    expect(copySourceDays([], "2026-12-07")).toEqual([]);
  });

  it("preselects the same weekday last week, then yesterday, then the newest day", () => {
    const withWeek = copySourceDays([...log, e("2026-11-30", "lunch", "Soup")], "2026-12-07");
    expect(defaultCopySource(withWeek, "2026-12-07")).toBe("2026-11-30");
    expect(defaultCopySource(copySourceDays(log, "2026-12-07"), "2026-12-07")).toBe("2026-12-06");
    expect(defaultCopySource(copySourceDays(log, "2026-12-12"), "2026-12-12")).toBe("2026-12-08");
    expect(defaultCopySource([], "2026-12-07")).toBeNull();
  });

  it("previews the entries and kcal a copy would add", () => {
    expect(copyPreview(log, "2026-12-04")).toEqual({ count: 3, kcal: 300 });
    expect(copyPreview(log, "2026-12-04", ["dinner"])).toEqual({ count: 2, kcal: 200 });
    expect(copyPreview(log, "2026-12-04", [])).toEqual({ count: 0, kcal: 0 });
    expect(copyPreview(log, "2026-11-01")).toEqual({ count: 0, kcal: 0 });
    expect(copyPreview([e("2026-12-01", "lunch", "A", 150.4), e("2026-12-01", "lunch", "B", Number.NaN)], "2026-12-01")).toEqual({ count: 2, kcal: 150 });
  });

  it("sums the kcal of each source day, ignoring invalid values", () => {
    const days = copySourceDays([e("2026-12-01", "lunch", "A", 120.6), e("2026-12-01", "dinner", "B", -5)], "2026-12-07");
    expect(days[0]?.kcal).toBe(121);
  });

  it("reports what a copy would duplicate", () => {
    const after = [...log, e("2026-12-07", "dinner", "Pasta"), e("2026-12-07", "dinner", "Salad", 100, 100)];
    expect(copyOverlap(after, "2026-12-04", "2026-12-07", ["dinner"])).toBe(2);
    expect(copyOverlap(after, "2026-12-04", "2026-12-07", ["breakfast"])).toBe(0);
    expect(copyOverlap(after, "2026-12-04", "2026-12-07", ["breakfast", "dinner"])).toBe(2);
    expect(copyOverlap(after, "2026-12-04", "2026-12-07", [])).toBe(0);
    expect(copyOverlap(after, "2026-12-07", "2026-12-07", ["dinner"])).toBe(0);
  });

  it("does not count a different portion as already added, and matches one-to-one", () => {
    const twice = [e("2026-12-01", "lunch", "Rice", 100, 150), e("2026-12-01", "lunch", "Rice", 100, 150), e("2026-12-07", "lunch", "Rice", 100, 150)];
    expect(copyOverlap(twice, "2026-12-01", "2026-12-07", ["lunch"])).toBe(1);
    expect(copyOverlap([e("2026-12-01", "lunch", "Rice", 100, 150), e("2026-12-07", "lunch", "Rice", 100, 200)], "2026-12-01", "2026-12-07", ["lunch"])).toBe(0);
  });
});

describe("planRangeCopy", () => {
  const e = (day: string, mealType: string, name: string, kcal = 100): FoodLogEntry => ({ day, mealType, foodId: null, name, grams: 100, kcal });
  const log = [
    e("2026-12-01", "breakfast", "Oats", 300),
    e("2026-12-01", "dinner", "Rice", 500),
    e("2026-12-02", "lunch", "Soup", 400),
    // 2026-12-03 has no meals
    e("2026-12-04", "breakfast", "Egg", 150),
  ];
  const base = { fromStart: "2026-12-01", days: 4, toStart: "2026-12-08" } as const;

  it("shifts every day by the same offset and leaves empty source days out", () => {
    const plan = planRangeCopy(log, { ...base, onExisting: "skip" });
    expect(plan.days.map((d) => [d.fromDay, d.toDay, d.count, d.kcal])).toEqual([
      ["2026-12-01", "2026-12-08", 2, 800],
      ["2026-12-02", "2026-12-09", 1, 400],
      ["2026-12-04", "2026-12-11", 1, 150],
    ]);
    expect(plan).toMatchObject({ entries: 4, copiedDays: 3, skippedDays: 0, mergedDays: 0 });
  });

  it("skips target days that already have entries in skip mode and reports them", () => {
    const plan = planRangeCopy([...log, e("2026-12-09", "lunch", "Pasta")], { ...base, onExisting: "skip" });
    expect(plan.days.find((d) => d.toDay === "2026-12-09")).toMatchObject({ existing: 1, skipped: true });
    expect(plan).toMatchObject({ entries: 3, copiedDays: 2, skippedDays: 1, mergedDays: 0 });
  });

  it("tops up target days in merge mode", () => {
    const plan = planRangeCopy([...log, e("2026-12-09", "lunch", "Pasta")], { ...base, onExisting: "merge" });
    expect(plan).toMatchObject({ entries: 4, copiedDays: 3, skippedDays: 0, mergedDays: 1 });
  });

  it("copies the original entries when the ranges overlap", () => {
    const plan = planRangeCopy(log, { fromStart: "2026-12-01", days: 2, toStart: "2026-12-02", onExisting: "merge" });
    expect(plan.days.map((d) => [d.fromDay, d.toDay, d.count])).toEqual([
      ["2026-12-01", "2026-12-02", 2],
      ["2026-12-02", "2026-12-03", 1],
    ]);
    expect(plan.days[0]?.existing).toBe(1);
  });

  it("works across a month and a clock-change boundary", () => {
    const l = [e("2026-10-24", "lunch", "A"), e("2026-10-25", "lunch", "B"), e("2026-10-26", "lunch", "C")];
    const plan = planRangeCopy(l, { fromStart: "2026-10-24", days: 3, toStart: "2026-10-31", onExisting: "skip" });
    expect(plan.days.map((d) => d.toDay)).toEqual(["2026-10-31", "2026-11-01", "2026-11-02"]);
  });

  it("returns an empty plan for invalid input", () => {
    for (const bad of [{ ...base, days: 1 }, { ...base, days: 8 }, { ...base, days: 2.5 }, { ...base, toStart: base.fromStart }, { ...base, toStart: "nope" }, { ...base, fromStart: "2026-13-40" }]) {
      expect(planRangeCopy(log, { ...bad, onExisting: "skip" })).toEqual({ days: [], entries: 0, copiedDays: 0, skippedDays: 0, mergedDays: 0 });
    }
  });
});

describe("fitsOwnFoods", () => {
  const today = "2026-12-05";
  const many = (name: string, kcal: number, extra: Partial<FoodLogEntry> = {}) =>
    Array.from({ length: 3 }, (_, i) => e(`2026-12-0${i + 1}`, "dinner", name, { kcal, ...extra }));
  it("is empty without history or without a meaningful remainder", () => {
    expect(fitsOwnFoods([], { kcal: 800 }, { today }, new Set(["jogurt"]))).toEqual([]);
    expect(fitsOwnFoods(many("jogurt", 90), { kcal: 40 }, { today }, new Set(["jogurt"]))).toEqual([]);
  });
  it("keeps only foods still in the own list that have a portion in grams", () => {
    const entries = [...many("jogurt", 150), ...many("skasowane", 150), ...many("bezgramow", 150, { grams: null })];
    const names = fitsOwnFoods(entries, { kcal: 600 }, { today }, new Set(["jogurt", "bezgramow"])).map((i) => i.name);
    expect(names).toEqual(["jogurt"]);
  });
});
