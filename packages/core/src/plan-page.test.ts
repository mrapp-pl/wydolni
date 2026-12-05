import { describe, expect, it } from "vitest";
import { BASE_PLAN_PAGES, PLAN_PAGES, PLAN_VARIANTS, PLAN_SEE_ALSO_MAX_GOALS, PUBLISHED_PLAN_SLUGS, getPlanPage, planSeeAlso, samplePlan } from "./plan-page";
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
      const spec = getPlanPage(slug)!;
      const { goalSlugs } = planSeeAlso(slug);
      expect(goalSlugs.length).toBeGreaterThan(0);
      expect(goalSlugs.length).toBeLessThanOrEqual(PLAN_SEE_ALSO_MAX_GOALS);
      expect(new Set(goalSlugs).size).toBe(goalSlugs.length);
      const secs = goalSlugs.map((g) => raceTargetBySlug(g)!.targetSeconds);
      for (const g of goalSlugs) expect(raceTargetBySlug(g)?.distanceKm).toBeCloseTo(spec.distanceKm, 2);
      expect(secs).toEqual([...secs].sort((a, b) => a - b));
    }
  });

  it("points at the pace table of the plan, variants at the table of their base plan", () => {
    for (const p of PLAN_PAGES) expect(planSeeAlso(p.slug).tableSlug, p.slug).toBe(p.variantOf ?? p.slug);
  });

  it("returns nothing for an unknown slug", () => {
    expect(planSeeAlso("nie-ma")).toEqual({ goalSlugs: [], tableSlug: null, relatedPlanSlugs: [] });
  });
});

describe("plan variants", () => {
  const variants = PLAN_VARIANTS;

  it("has 6-8 variants with unique slugs, all published", () => {
    expect(variants.length).toBeGreaterThanOrEqual(6);
    expect(variants.length).toBeLessThanOrEqual(8);
    expect(new Set(PLAN_PAGES.map((p) => p.slug)).size).toBe(PLAN_PAGES.length);
    for (const v of variants) expect(PUBLISHED_PLAN_SLUGS).toContain(v.slug);
  });

  it("every variant points at a base plan of the same distance", () => {
    for (const v of variants) {
      const base = BASE_PLAN_PAGES.find((b) => b.slug === v.variantOf);
      expect(base, v.slug).toBeDefined();
      expect(base?.kind, v.slug).toBe(v.kind);
      expect(v.slug.startsWith(base!.slug), v.slug).toBe(true);
    }
  });

  it("slug weeks / days match the plan the core generator builds", () => {
    for (const v of variants) {
      const plan = samplePlan(v);
      const weeksInSlug = /-(\d+)-tygodni$/.exec(v.slug)?.[1];
      const daysInSlug = /-(\d)-dni$/.exec(v.slug)?.[1];
      if (weeksInSlug) expect(plan.weeks, v.slug).toBe(Number(weeksInSlug));
      if (daysInSlug) expect(plan.days.length, v.slug).toBe(Number(daysInSlug));
      expect(plan.weeks, v.slug).toBe(v.weeks);
      expect(plan.days.length, v.slug).toBe(v.daysPerWeek);
    }
  });

  it("every plan links to the other plans of its distance, never to itself", () => {
    for (const p of PLAN_PAGES) {
      const { relatedPlanSlugs } = planSeeAlso(p.slug);
      expect(relatedPlanSlugs, p.slug).not.toContain(p.slug);
      for (const r of relatedPlanSlugs) {
        if (p.slug === "15-km") continue; // no sibling plans: points at the nearest distances (see below)
        expect(getPlanPage(r)?.distanceKm, p.slug).toBeCloseTo(p.distanceKm, 2);
      }
    }
    expect(planSeeAlso("10-km").relatedPlanSlugs).toEqual(["10-km-8-tygodni", "10-km-5-dni"]);
    expect(planSeeAlso("10-km-5-dni").relatedPlanSlugs).toEqual(["10-km", "10-km-8-tygodni"]);
    expect(planSeeAlso("15-km").relatedPlanSlugs).toEqual(["10-km", "polmaraton"]);
    expect(planSeeAlso("15-km").goalSlugs.every((g) => g.startsWith("15-km-"))).toBe(true);
  });

  it("each variant offers goal pages of its own distance", () => {
    for (const v of variants) expect(planSeeAlso(v.slug).goalSlugs.length, v.slug).toBeGreaterThan(0);
  });
});

describe("15 km plan page", () => {
  const spec = getPlanPage("15-km")!;
  const plan = samplePlan(spec);

  it("uses the existing generator: 12 weeks, 4 run days, volume rises to a peak and the example week is not a rest week", () => {
    expect(spec).toMatchObject({ distanceKm: 15, weeks: 12, daysPerWeek: 4 });
    expect(plan.weeks).toBe(12);
    expect(plan.peakWeekKm).toBeGreaterThan(spec.baseWeeklyKm);
    expect(plan.days.length).toBe(4);
    expect(plan.restWeekdays.length).toBe(3);
    expect(plan.longestRunKm).toBeLessThanOrEqual(18);
  });
});
