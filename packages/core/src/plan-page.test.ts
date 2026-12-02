import { describe, expect, it } from "vitest";
import { PLAN_PAGES, PLAN_SEE_ALSO_MAX_GOALS, PUBLISHED_PLAN_SLUGS, getPlanPage, planSeeAlso, samplePlan } from "./plan-page";
import { raceTargetBySlug } from "./race-targets";

describe("samplePlan", () => {
  it("ma tyle tygodni, ile w specyfikacji (stałe wejście)", () => {
    for (const spec of PLAN_PAGES) expect(samplePlan(spec).weeks).toBe(spec.weeks);
  });

  it("10 km: stały przykładowy tydzień z dniami w kolejności i bez dubli", () => {
    const plan = samplePlan(getPlanPage("10-km")!);
    expect(plan.days.length).toBe(4);
    const weekdays = plan.days.map((d) => d.weekday);
    expect(weekdays).toEqual([...weekdays].sort((a, b) => a - b));
    expect(new Set(weekdays).size).toBe(weekdays.length);
    expect(plan.days.some((d) => d.quality)).toBe(true);
    expect(plan.days.at(-1)?.long).toBe(true);
    expect(plan.days.reduce((s, d) => s + d.distanceKm, 0)).toBeCloseTo(plan.volumeKm, 0);
    expect(plan.peakWeekKm).toBeGreaterThanOrEqual(plan.volumeKm);
  });

  it("najdłuższy bieg nie przekracza limitu dla dystansu", () => {
    expect(samplePlan(getPlanPage("5-km")!).longestRunKm).toBeLessThanOrEqual(16);
    expect(samplePlan(getPlanPage("10-km")!).longestRunKm).toBeLessThanOrEqual(18);
    expect(samplePlan(getPlanPage("polmaraton")!).longestRunKm).toBeLessThanOrEqual(24);
    expect(samplePlan(getPlanPage("maraton")!).longestRunKm).toBeLessThanOrEqual(32);
  });

  it("maraton: opublikowany, 5 dni biegowych, wybieganie na końcu tygodnia", () => {
    expect(PUBLISHED_PLAN_SLUGS).toContain("maraton");
    const plan = samplePlan(getPlanPage("maraton")!);
    expect(plan.weeks).toBe(16);
    expect(plan.days.length).toBe(5);
    expect(plan.days.at(-1)?.long).toBe(true);
    expect(plan.longestRunKm).toBeGreaterThan(samplePlan(getPlanPage("polmaraton")!).longestRunKm);
  });

  it("każdy opublikowany adres ma specyfikację", () => {
    for (const slug of PUBLISHED_PLAN_SLUGS) expect(getPlanPage(slug)).toBeDefined();
  });

  it("dni wolne dopełniają dni biegowe do siedmiu, a żaden plan nie ma 7 dni biegowych", () => {
    for (const spec of PLAN_PAGES) {
      const plan = samplePlan(spec);
      expect(plan.days.length + plan.restWeekdays.length).toBe(7);
      expect(plan.restWeekdays.length).toBeGreaterThanOrEqual(1);
      for (const d of plan.days) expect(plan.restWeekdays).not.toContain(d.weekday);
    }
  });

  it("nieznany adres → undefined", () => {
    expect(getPlanPage("100-km")).toBeUndefined();
  });
});

describe("planSeeAlso", () => {
  it("gives up to 6 goal pages of the plan's own distance, fastest first, with no duplicates", () => {
    for (const slug of PUBLISHED_PLAN_SLUGS) {
      const kind = getPlanPage(slug)!.kind;
      const { goalSlugs } = planSeeAlso(slug);
      expect(goalSlugs.length).toBeGreaterThan(0);
      expect(goalSlugs.length).toBeLessThanOrEqual(PLAN_SEE_ALSO_MAX_GOALS);
      expect(new Set(goalSlugs).size).toBe(goalSlugs.length);
      const secs = goalSlugs.map((g) => raceTargetBySlug(g)!.targetSeconds);
      for (const g of goalSlugs) expect(raceTargetBySlug(g)?.distance).toBe(kind);
      expect(secs).toEqual([...secs].sort((a, b) => a - b));
    }
  });

  it("points at the pace table of the same slug", () => {
    for (const slug of PUBLISHED_PLAN_SLUGS) expect(planSeeAlso(slug).tableSlug).toBe(slug);
  });

  it("returns nothing for an unknown slug", () => {
    expect(planSeeAlso("nie-ma")).toEqual({ goalSlugs: [], tableSlug: null });
  });
});
