import { describe, expect, it } from "vitest";
import { fuelCheck, fuelHint, fuelHintKey, fuelRows, fuelTargetFromMacros, strengthFuelRows, type FuelDayInput } from "./fuel-check";
import { dayTarget } from "./meals";

const target = { carbsMinG: 400, proteinG: 120 };
const day = (extra: Partial<FuelDayInput>): FuelDayInput => ({
  day: "2026-12-01",
  kind: "quality",
  logged: { kcal: 2800, carbsG: 420, proteinG: 130 },
  target,
  ...extra,
});

describe("fuelCheck", () => {
  it("marks a hard day that meets targets ok", () => {
    const w = fuelCheck([day({})]);
    expect(w.days[0]).toMatchObject({ carbs: { status: "ok", gapG: 0 }, protein: { status: "ok" }, reasons: [] });
    expect(w).toMatchObject({ assessed: 1, lowDays: 0, unknownDays: 0 });
  });
  it("reports an under-fuelled hard day with gaps and reason codes", () => {
    const w = fuelCheck([day({ kind: "long", logged: { kcal: 1800, carbsG: 250, proteinG: 70 } })]);
    expect(w.days[0]!.carbs).toMatchObject({ status: "low", gapG: 150 });
    expect(w.days[0]!.protein).toMatchObject({ status: "low", gapG: 50 });
    expect(w.days[0]!.reasons).toEqual(["carbs-low", "protein-low"]);
    expect(w.lowDays).toBe(1);
  });
  it("treats 80% of target as ok and just below as low", () => {
    expect(fuelCheck([day({ logged: { kcal: 2000, carbsG: 320, proteinG: 96 } })]).days[0]!.reasons).toEqual([]);
    expect(fuelCheck([day({ logged: { kcal: 2000, carbsG: 319, proteinG: 96 } })]).days[0]!.reasons).toEqual(["carbs-low"]);
  });
  it("ignores rest and easy days and days without a kind", () => {
    const w = fuelCheck([day({ kind: "rest" }), day({ kind: "easy" }), day({ kind: null })]);
    expect(w.days).toEqual([]);
  });
  it("returns unknown, never low, for an unlogged day", () => {
    for (const logged of [null, { kcal: 0, carbsG: 0, proteinG: 0 }]) {
      const w = fuelCheck([day({ logged })]);
      expect(w.days[0]).toMatchObject({ carbs: { status: "unknown" }, protein: { status: "unknown" }, reasons: ["not-logged"] });
      expect(w).toMatchObject({ assessed: 0, lowDays: 0, unknownDays: 1 });
    }
  });
  it("flags a logged day with no carb data as none, not low", () => {
    const w = fuelCheck([day({ logged: { kcal: 900, carbsG: null, proteinG: 100 } })]);
    expect(w.days[0]!.carbs.status).toBe("none");
    expect(w.days[0]!.reasons).toEqual(["carbs-none"]);
    expect(w.lowDays).toBe(0);
  });
  it("assesses race days and counts the week", () => {
    const w = fuelCheck([
      day({ day: "2026-12-01", kind: "quality" }),
      day({ day: "2026-12-03", kind: "quality", logged: { kcal: 1500, carbsG: 150, proteinG: 100 } }),
      day({ day: "2026-12-05", kind: "race", logged: null }),
      day({ day: "2026-12-06", kind: "rest" }),
    ]);
    expect(w).toMatchObject({ assessed: 2, lowDays: 1, unknownDays: 1 });
    expect(w.days.map((d) => d.kind)).toEqual(["quality", "quality", "race"]);
  });
  it("builds targets from dayTarget macros", () => {
    const r = dayTarget({ body: { sex: "male", weightKg: 70, heightCm: 178, ageYears: 35 }, kind: "long", runKm: 20 });
    const t = fuelTargetFromMacros(r.macros);
    expect(t.carbsMinG).toBeCloseTo(6 * r.macros.referenceWeightKg);
    expect(t.proteinG).toBe(r.macros.proteinG);
  });
});

describe("fuelRows", () => {
  it("leaves out unknown days and flags low and missing nutrients", () => {
    const week = fuelCheck([
      day({ day: "2026-12-01" }),
      day({ day: "2026-12-03", kind: "long", logged: { kcal: 1800, carbsG: 250, proteinG: 130 } }),
      day({ day: "2026-12-05", logged: { kcal: 1500, carbsG: null, proteinG: 130 } }),
      day({ day: "2026-12-06", logged: null }),
    ]);
    const rows = fuelRows(week);
    expect(rows.map((r) => [r.day, r.status, r.hints])).toEqual([
      ["2026-12-01", "ok", []],
      ["2026-12-03", "low", ["carbs"]],
      ["2026-12-05", "none", ["carbs"]],
    ]);
    expect(rows[1]!.carbs).toEqual({ loggedG: 250, targetG: 400 });
  });
  it("is empty when nothing was logged on hard days or there are none", () => {
    expect(fuelRows(fuelCheck([day({ logged: null })]))).toEqual([]);
    expect(fuelRows(fuelCheck([day({ kind: "easy" })]))).toEqual([]);
  });
});

describe("fuelHintKey", () => {
  const rows = (logged: FuelDayInput["logged"]) => fuelRows(fuelCheck([day({ logged })]));
  it("picks the hint by which nutrients need attention", () => {
    expect(fuelHintKey(rows({ kcal: 2800, carbsG: 420, proteinG: 130 }))).toBe("allOk");
    expect(fuelHintKey(rows({ kcal: 2000, carbsG: 200, proteinG: 130 }))).toBe("hintCarbs");
    expect(fuelHintKey(rows({ kcal: 2000, carbsG: 420, proteinG: 50 }))).toBe("hintProtein");
    expect(fuelHintKey(rows({ kcal: 1000, carbsG: 200, proteinG: 50 }))).toBe("hintBoth");
  });
});

describe("fuelHint", () => {
  const target = { carbsMinG: 300, proteinG: 120 };
  const logged = (carbsG: number | null) => ({ kcal: 1500, carbsG, proteinG: 60 });

  it("is hidden on easy and rest days", () => {
    expect(fuelHint({ today: { kind: "easy", target, logged: logged(100) }, tomorrow: { kind: "rest", target } })).toBeNull();
  });
  it("is hidden when nothing is logged today", () => {
    expect(fuelHint({ today: { kind: "long", target, logged: null }, tomorrow: null })).toBeNull();
    expect(fuelHint({ today: { kind: "long", target, logged: { kcal: 0, carbsG: null, proteinG: null } }, tomorrow: null })).toBeNull();
  });
  it("reports low carbs on a key day so far", () => {
    expect(fuelHint({ today: { kind: "quality", target, logged: logged(120.04) }, tomorrow: null })).toEqual({
      when: "today", kind: "quality", carbsLoggedG: 120, carbsTargetG: 300, gapG: 180, status: "low",
    });
  });
  it("reports ok when the target is within reach", () => {
    expect(fuelHint({ today: { kind: "race", target, logged: logged(250) }, tomorrow: null })?.status).toBe("ok");
  });
  it("uses tomorrow's key session when today is easy, never marking it low", () => {
    const h = fuelHint({ today: { kind: "easy", target, logged: logged(50) }, tomorrow: { kind: "long", target } });
    expect(h).toMatchObject({ when: "tomorrow", kind: "long", status: "ok", gapG: 250 });
  });
  it("prefers today's key session over tomorrow's", () => {
    expect(fuelHint({ today: { kind: "quality", target, logged: logged(300) }, tomorrow: { kind: "long", target } })?.when).toBe("today");
  });
  it("treats missing carbs as zero and skips a zero target", () => {
    expect(fuelHint({ today: { kind: "long", target, logged: logged(null) }, tomorrow: null })?.carbsLoggedG).toBe(0);
    expect(fuelHint({ today: { kind: "long", target: { carbsMinG: 0, proteinG: 0 }, logged: logged(10) }, tomorrow: null })).toBeNull();
  });
});

describe("strength days", () => {
  it("judges only protein on a strength day without a hard run and counts it apart", () => {
    const w = fuelCheck([day({ kind: "easy", strength: true, logged: { kcal: 2000, carbsG: 50, proteinG: 90 } })]);
    expect(w).toMatchObject({ days: [], assessed: 0, lowDays: 0, strengthDays: [{ protein: { status: "low", gapG: 30 } }] });
    expect(strengthFuelRows(w)).toEqual([{ day: "2026-12-01", status: "low", protein: { loggedG: 90, targetG: 120 } }]);
  });
  it("keeps the 80% tolerance and works without a day kind", () => {
    expect(strengthFuelRows(fuelCheck([day({ kind: null, strength: true, logged: { kcal: 2000, carbsG: null, proteinG: 96 } })]))[0]!.status).toBe("ok");
  });
  it("stays one hard-day row, flagged, when both fall on the same day", () => {
    const w = fuelCheck([day({ strength: true })]);
    expect(w.strengthDays).toEqual([]);
    expect(fuelRows(w)).toMatchObject([{ kind: "quality", strength: true }]);
  });
  it("gives no verdict without logged food (also today, passed as not logged)", () => {
    const w = fuelCheck([day({ kind: "rest", strength: true, logged: null })]);
    expect(w.strengthDays[0]!.protein.status).toBe("unknown");
    expect(strengthFuelRows(w)).toEqual([]);
  });
});
