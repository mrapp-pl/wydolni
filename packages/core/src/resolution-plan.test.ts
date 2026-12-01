import { describe, expect, it } from "vitest";
import { RESOLUTION_GOALS, RESOLUTION_MAX_WEEKS, isJanuaryBlockSeason, isResolutionSeason, resolutionPlan, type ResolutionGoal, type ResolutionInput } from "./resolution-plan";

const base: ResolutionInput = { weeklyKm: 10, goal: "10k", today: "2026-12-28", deadline: "2027-05-30" };
const ok = (r: ReturnType<typeof resolutionPlan>) => {
  if (!r.ok) throw new Error(`oczekiwano ok, jest ${r.issue}`);
  return r;
};

describe("resolutionPlan", () => {
  it("realistyczny cel: etapy po miesiącach, rosną, kończą na celu, bez nadmiaru", () => {
    const r = ok(resolutionPlan(base));
    expect(r.tooAmbitious).toBe(false);
    expect(r.reachedKm).toBe(22);
    expect(r.nearestGoal).toBe("10k");
    expect(r.stages[0]!.month).toBe("2026-12"); // 28.12 to poniedziałek — pierwszy tydzień planu
    expect(r.stages.reduce((s, x) => s + x.weeks, 0)).toBe(r.weeksAvailable);
    expect(Math.max(...r.stages.map((s) => s.toKm))).toBeLessThanOrEqual(22);
    const months = r.stages.map((s) => s.month);
    expect(months).toEqual([...months].sort());
  });

  it("żaden tydzień nie rośnie o więcej niż 10% (próg z WEEK_RULES)", () => {
    const r = ok(resolutionPlan({ ...base, weeklyKm: 20, goal: "marathon", deadline: "2027-12-12" }));
    for (const s of r.stages) expect(s.toKm).toBeLessThanOrEqual(s.fromKm * 1.1 ** s.weeks + 0.2);
  });

  it("maraton za 3 miesiące od 10 km: zbyt ambitny, uczciwy etap pośredni", () => {
    const r = ok(resolutionPlan({ ...base, goal: "marathon", deadline: "2027-03-28" }));
    expect(r.tooAmbitious).toBe(true);
    expect(r.reachedKm).toBeLessThan(RESOLUTION_GOALS.marathon.targetKm);
    expect(r.nearestGoal).not.toBe("marathon");
    expect(r.nearestGoal).not.toBeNull();
  });

  it("wolumen wystarcza, ale za mało tygodni na cel → zbyt ambitny", () => {
    const r = ok(resolutionPlan({ weeklyKm: 60, goal: "marathon", today: "2027-01-02", deadline: "2027-03-21" }));
    expect(r.tooAmbitious).toBe(true);
    expect(r.nearestGoal).toBe("10k");
  });

  it("zaczynam od zera: flaga i start od 5 km", () => {
    const r = ok(resolutionPlan({ weeklyKm: 0, goal: "5k", today: "2026-12-28", deadline: "2027-04-30" }));
    expect(r.fromBeginner).toBe(true);
    expect(r.stages[0]!.fromKm).toBe(5);
    expect(r.tooAmbitious).toBe(false);
  });

  it("już na poziomie celu: wszystko trzymane na celu", () => {
    const r = ok(resolutionPlan({ ...base, weeklyKm: 30, goal: "10k" }));
    expect(r.stages.every((s) => s.fromKm === 22 && s.toKm === 22)).toBe(true);
    expect(r.tooAmbitious).toBe(false);
  });

  it("po 3 tygodniach wzrostu jest lżejszy tydzień (−20%)", () => {
    const r = ok(resolutionPlan({ weeklyKm: 10, goal: "marathon", today: "2027-01-04", deadline: "2027-02-01" }));
    // 4 tygodnie w styczniu: 10, 11, 12.1, potem 12.1×0,8 = 9.7 (nie wchodzi do toKm — to maks.)
    expect(r.stages[0]!.fromKm).toBe(10);
    expect(r.stages[0]!.toKm).toBe(12.1);
  });

  it("każdy cel działa", () => {
    for (const goal of Object.keys(RESOLUTION_GOALS) as ResolutionGoal[]) {
      expect(resolutionPlan({ ...base, goal, deadline: "2027-12-12" }).ok).toBe(true);
    }
  });

  it("odrzuca: przeszłość, za blisko, za daleko, zły format, NaN, ujemne i absurdalne km, zły cel", () => {
    expect(resolutionPlan({ ...base, deadline: "2026-12-28" })).toEqual({ ok: false, issue: "past" });
    expect(resolutionPlan({ ...base, deadline: "2026-12-30" })).toEqual({ ok: false, issue: "too_soon" });
    expect(resolutionPlan({ ...base, deadline: "2030-01-01" })).toEqual({ ok: false, issue: "too_far" });
    expect(RESOLUTION_MAX_WEEKS).toBe(104);
    expect(resolutionPlan({ ...base, deadline: "30.05.2027" })).toEqual({ ok: false, issue: "bad_date" });
    expect(resolutionPlan({ ...base, weeklyKm: Number.NaN })).toEqual({ ok: false, issue: "weekly_km" });
    expect(resolutionPlan({ ...base, weeklyKm: -1 })).toEqual({ ok: false, issue: "weekly_km" });
    expect(resolutionPlan({ ...base, weeklyKm: 500 })).toEqual({ ok: false, issue: "weekly_km" });
    expect(resolutionPlan({ ...base, goal: "ultra" as ResolutionGoal })).toEqual({ ok: false, issue: "goal" });
  });
});

describe("isResolutionSeason (#1158)", () => {
  it("26.12–15.01 włącznie", () => {
    for (const d of ["2026-12-26", "2026-12-31", "2027-01-01", "2027-01-15"]) expect(isResolutionSeason(d)).toBe(true);
  });
  it("poza oknem i dla błędnych dat — nie", () => {
    for (const d of ["2026-12-25", "2027-01-16", "2027-06-15", "2026-11-30", "", "nie-data", "2027-02-30"]) expect(isResolutionSeason(d)).toBe(false);
  });
});

describe("isJanuaryBlockSeason (#1179)", () => {
  it("obejmuje 15.12–31.01", () => {
    for (const d of ["2026-12-15", "2026-12-31", "2027-01-20", "2027-01-31"]) expect(isJanuaryBlockSeason(d)).toBe(true);
  });
  it("poza sezonem i dla złej daty wyłączone", () => {
    for (const d of ["2026-12-14", "2027-02-01", "2027-07-01", "nie-data"]) expect(isJanuaryBlockSeason(d)).toBe(false);
  });
});
