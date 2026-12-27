import { describe, expect, it } from "vitest";
import { dayTarget } from "./meals";
import { dayTargetReasons, type TargetReasonsInput } from "./target-reasons";

const body = { weightKg: 70, heightCm: 175, ageYears: 35, sex: "male" as const };
const base = (over: Partial<TargetReasonsInput> & { target: TargetReasonsInput["target"] }): TargetReasonsInput => ({
  kind: "easy", kindSource: "plan", runKm: 0, runSource: "none", energySource: "manual", weightKg: 70, ...over,
});
const codes = (r: ReturnType<typeof dayTargetReasons>) => r.map((x) => x.code);

describe("dayTargetReasons", () => {
  it("adds a strength reason only when minutes were counted into the energy need", () => {
    const target = dayTarget({ body, kind: "rest", strengthMin: 45 });
    const reasons = dayTargetReasons(base({ target, kind: "rest", strengthMin: 45, strengthPlanned: true }));
    expect(codes(reasons).slice(0, 3)).toEqual(["energy", "strength", "dayKind"]);
    expect(reasons).toContainEqual({ code: "strength", minutes: 45, kcal: Math.round(target.energy.strength), planned: true });
    expect(codes(dayTargetReasons(base({ target: dayTarget({ body, kind: "rest" }), kind: "rest" })))).not.toContain("strength");
  });

  it("says there is not enough data when no target can be computed", () => {
    expect(dayTargetReasons(base({ target: null }))).toEqual([{ code: "noData" }]);
  });

  it("lists energy, run, day type, deficit and weight basis for a rest-day reduction", () => {
    const target = dayTarget({ body, kind: "rest", deficitPerDay: 400 });
    const reasons = dayTargetReasons(base({ target, kind: "rest", kindSource: "manual" }));
    expect(codes(reasons).slice(0, 3)).toEqual(["energy", "dayKind", "deficit"]);
    expect(codes(reasons).at(-1)).toBe("weightBasis");
    expect(reasons.find((r) => r.code === "deficit")).toMatchObject({ kcal: Math.round(target.deficit), from: "manual" });
  });

  it("names the run and its source, and the training day without deficit", () => {
    const target = dayTarget({ body, kind: "long", runKm: 18, deficitPerDay: 400 });
    const reasons = dayTargetReasons(base({ target, kind: "long", runKm: 18, runSource: "plan" }));
    expect(reasons).toContainEqual({ code: "run", km: 18, source: "plan" });
    expect(reasons).toContainEqual({ code: "exempt", kind: "long" });
    expect(codes(reasons)).not.toContain("deficit");
    expect(reasons[0]).toMatchObject({ code: "energy" });
    expect((reasons[0] as { runKcal: number }).runKcal).toBeGreaterThan(0);
  });

  it("reports maintenance when no deficit was asked for", () => {
    const target = dayTarget({ body, kind: "rest" });
    expect(codes(dayTargetReasons(base({ target, kind: "rest" })))).toContain("maintenance");
  });

  it("reports a surplus from a weight goal", () => {
    const target = dayTarget({ body, kind: "easy", surplusPerDay: 300 });
    expect(dayTargetReasons(base({ target, energySource: "goal" }))).toContainEqual({ code: "surplus", kcal: 300, from: "goal" });
  });

  it("explains a minor, a protected-carbs day and the kcal floor", () => {
    const minor = dayTarget({ body: { ...body, ageYears: 16 }, kind: "rest", deficitPerDay: 400 });
    expect(codes(dayTargetReasons(base({ target: minor, kind: "rest" })))).toContain("minor");
    const small = dayTarget({ body: { weightKg: 48, heightCm: 158, ageYears: 60, sex: "female" }, kind: "rest", deficitPerDay: 600 });
    const reasons = dayTargetReasons(base({ target: small, kind: "rest", weightKg: 48 }));
    expect(small.kcalFloor !== null || small.carbsProtected || small.carbsReduced).toBe(true);
    if (small.kcalFloor !== null) expect(reasons).toContainEqual({ code: "kcalFloor", kcal: Math.round(small.kcalFloor) });
  });

  it("shows the reference weight next to the actual weight", () => {
    const heavy = { weightKg: 110, heightCm: 175, ageYears: 40, sex: "male" as const };
    const target = dayTarget({ body: heavy, kind: "easy" });
    const w = dayTargetReasons(base({ target, weightKg: 110 })).find((r) => r.code === "weightBasis");
    expect(w).toMatchObject({ actualKg: 110 });
    expect((w as { referenceKg: number }).referenceKg).toBeLessThan(110);
  });
});
