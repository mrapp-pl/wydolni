import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { generateBlock } from "./generator";
import { PLAN_PAGES, PUBLISHED_PLAN_SLUGS, getPlanPage, planStartsForRace, samplePlan } from "./plan-page";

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

describe("planStartsForRace", () => {
  it("returns Mondays for every plan; the longest plan starts earliest", () => {
    const rows = planStartsForRace("2027-04-18", "2026-12-02")!;
    expect(rows.map((r) => r.slug)).toEqual(PLAN_PAGES.map((p) => p.slug));
    for (const r of rows) expect(new Date(`${r.firstMonday}T00:00:00Z`).getUTCDay()).toBe(1);
    const starts = rows.map((r) => r.firstMonday);
    expect([...starts].sort().reverse()).toEqual(starts);
  });

  it("agrees with the generator: planned weeks equal N on the first Monday and N - 1 a day later", () => {
    for (const raceDate of ["2027-04-18", "2027-04-19", "2027-04-20", "2027-02-14"]) {
      for (const spec of PLAN_PAGES) {
        const info = planStartsForRace(raceDate, "2026-10-01")!.find((r) => r.slug === spec.slug)!;
        const gen = (today: string) =>
          generateBlock({
            race: { date: raceDate, distanceKm: spec.distanceKm, name: "Start", priority: "A" },
            today,
            level: spec.level,
            baseWeeklyKm: spec.baseWeeklyKm,
            daysPerWeek: spec.daysPerWeek,
          }).weeks.length;
        expect(gen(info.firstMonday), `${raceDate} ${spec.slug}`).toBe(spec.weeks);
        expect(gen(addDays(info.firstMonday, 1)), `${raceDate} ${spec.slug}`).toBe(spec.weeks - 1);
      }
    }
  });

  it("crosses the year boundary", () => {
    const marathon = planStartsForRace("2027-02-14", "2026-10-01")!.find((r) => r.slug === "maraton")!;
    expect(marathon.firstMonday.startsWith("2026-")).toBe(true);
    const fiveK = planStartsForRace("2027-01-10", "2026-12-02")!.find((r) => r.slug === "5-km")!;
    expect(fiveK.firstMonday.startsWith("2026-")).toBe(true);
  });

  it("marks plans that no longer fit and handles the start day itself", () => {
    // race on Sunday 2027-04-18 -> race Monday 2027-04-12; 10 km plan (12 weeks) starts 2027-01-25
    const [, tenK] = planStartsForRace("2027-04-18", "2027-01-25")!;
    expect(tenK!.firstMonday).toBe("2027-01-25");
    expect(tenK!.fits).toBe(true);
    expect(planStartsForRace("2027-04-18", "2027-01-26")![1]!.fits).toBe(false);
  });

  it("returns null for past, same-day or invalid dates", () => {
    expect(planStartsForRace("2026-12-01", "2026-12-02")).toBeNull();
    expect(planStartsForRace("2026-12-02", "2026-12-02")).toBeNull();
    expect(planStartsForRace("2027-02-30", "2026-12-02")).toBeNull();
    expect(planStartsForRace("", "2026-12-02")).toBeNull();
  });
});
