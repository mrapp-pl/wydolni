import { describe, expect, it } from "vitest";
import { resizeFittedSession } from "./fitted-session";
import { generateLevelPlan } from "./level-plan";
import { formatPlanPaces, parsePlanPaces } from "./plan-paces";
import { workoutFromPlanDay, type Workout } from "./workout";

const hard = { title: "5×1 km", description: "Rozgrzewka ok. 2 km (5:40–6:10/km). 5×1 km w tempie progowym (4:30/km), przerwa 1:00 truchtu. Schłodzenie ok. 2 km.", km: 10 };

describe("resizeFittedSession", () => {
  it("a hard session: only the warm-up and the cool-down change", () => {
    expect(resizeFittedSession(hard, 12)).toEqual({ fits: true, title: "5×1 km", description: hard.description.replaceAll("ok. 2 km", "ok. 3 km") });
    expect(resizeFittedSession(hard, 9)).toEqual({ fits: true, title: "5×1 km", description: hard.description.replaceAll("ok. 2 km", "ok. 1,5 km") });
  });

  it("too few km for the hard part = the shortest distance that works", () => {
    expect(resizeFittedSession(hard, 8)).toMatchObject({ fits: true });
    expect(resizeFittedSession(hard, 7.9)).toEqual({ fits: false, minKm: 8 });
  });

  it("runs named by their distance get the new one in the name", () => {
    const run = (title: string, km: number, to: number, description = "Spokojnie.") => resizeFittedSession({ title, description, km }, to);
    expect(run("10 km spokojnie", 10, 12.5)).toMatchObject({ title: "12,5 km spokojnie", description: "Spokojnie." });
    expect(run("8 km spokojnie + 6×100 m", 8, 6)).toMatchObject({ title: "6 km spokojnie + 6×100 m" });
    expect(run("8 km spokojnie + 6×100 m", 8, 2)).toEqual({ fits: false, minKm: 2.2 });
    expect(run("21 km, w tym 3×3 km", 21, 18)).toMatchObject({ title: "18 km, w tym 3×3 km" });
    expect(run("21 km, w tym 3×3 km", 21, 12)).toEqual({ fits: false, minKm: 13 });
    expect(run("24 km, ostatnie 4 km w tempie progowym", 24, 20)).toMatchObject({ title: "20 km, ostatnie 4 km w tempie progowym" });
    expect(run("24 km, ostatnie 4 km w tempie progowym", 24, 4)).toEqual({ fits: false, minKm: 5 });
  });

  it("the advice to split a long easy day follows the new km", () => {
    const day = { title: "18 km spokojnie", description: "Spokojny bieg. Możesz go podzielić na dwa biegi: 11 i 7 km.", km: 18 };
    expect(resizeFittedSession(day, 20)).toMatchObject({ description: "Spokojny bieg. Możesz go podzielić na dwa biegi: 12 i 8 km." });
    expect(resizeFittedSession(day, 12)).toMatchObject({ description: "Spokojny bieg." });
  });

  it("a day without a title keeps none; a text that is not the plan's cannot be kept", () => {
    expect(resizeFittedSession({ title: null, description: null, km: 8 }, 6)).toEqual({ fits: true, title: null, description: null });
    expect(resizeFittedSession({ title: "Zabawa biegowa", description: "Po lesie.", km: 8 }, 6)).toBeNull();
  });

  it("every day of generated plans can be made longer, and the watch gets the same hard part", () => {
    const hardPart = (w: Workout) => w.steps.filter((s) => s.kind === "repeat");
    for (const [distanceKm, targetSeconds, baseWeeklyKm, daysPerWeek] of [[21.0975, 7200, 30, 4], [21.0975, 4500, 85, 7], [10, 3000, 35, 5], [5, 975, 80, 6]] as const) {
      const plan = generateLevelPlan({ race: { date: "2027-03-07", distanceKm, name: "Start", priority: "A" }, today: "2026-11-27", targetSeconds, baseWeeklyKm, daysPerWeek })!;
      for (const d of plan.days.filter((x) => x.kind !== "race")) {
        const to = d.distanceKm + 1.5;
        const longer = resizeFittedSession({ title: d.title, description: d.description, km: d.distanceKm }, to);
        if (!longer?.fits) throw new Error(`${d.title}: not longer`);
        const watch = (title: string | null, description: string | null, km: number) =>
          workoutFromPlanDay({ unitCode: d.unit ?? null, title, description, distanceKm: km, paces: parsePlanPaces(formatPlanPaces(d.workKm, d.paces)), t10k: null, hrZones: null, level: "B", target: "pace" })!;
        expect(hardPart(watch(longer.title, longer.description, to)), d.title).toEqual(hardPart(watch(d.title, d.description, d.distanceKm)));
      }
    }
  });
});
