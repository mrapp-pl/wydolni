import { describe, expect, it } from "vitest";
import { placeReadySessions, scheduleReadyPlan } from "@wydolni/core/strength-ready-days";
import { readyPlan } from "@wydolni/core/strength-ready-plans";
import { dayAfterRunningPlans, freeTitle, loadReadyPlans, toWholePlan, type ReadyPlansSources } from "./strength-ready-save";

const numbered = (n: number) => `Siła w domu (${n})`;

describe("freeTitle", () => {
  it("keeps a free name and numbers a taken one", () => {
    expect(freeTitle("Siła w domu", [], numbered)).toBe("Siła w domu");
    expect(freeTitle("Siła w domu", ["Siła w domu", "Siła w domu (2)"], numbered)).toBe("Siła w domu (3)");
  });
});

describe("dayAfterRunningPlans", () => {
  const running = (lastDay: string | null) => ({ title: "Plan", coached: false, lastDay });
  it("is the day after the last dated session", () => {
    expect(dayAfterRunningPlans([running("2026-03-10"), running("2026-03-04")], "2026-03-02")).toBe("2026-03-11");
  });
  it("is unknown without plans or with undated sessions", () => {
    expect(dayAfterRunningPlans([], "2026-03-02")).toBeNull();
    expect(dayAfterRunningPlans([running("2026-03-10"), running(null)], "2026-03-02")).toBeNull();
  });
});

describe("loadReadyPlans", () => {
  it("reads runs from Monday of this week and marks only C races as minor", async () => {
    const asked: string[] = [];
    const sources: ReadyPlansSources = {
      strength: { listPrograms: async () => [], library: async () => [], load: async () => null },
      runs: async (from, to) => { asked.push(from, to); return []; },
      races: async (from) => { asked.push(from); return [{ race_date: "2026-03-20", priority: "C" }, { race_date: "2026-04-20", priority: "A" }]; },
    };
    const data = await loadReadyPlans(sources, "2026-03-04");
    expect(asked).toEqual(["2026-03-02", "2026-12-21", "2026-03-03"]);
    expect(data.races).toEqual([{ date: "2026-03-20", minor: true }, { date: "2026-04-20", minor: false }]);
    expect(data.running).toEqual([]);
  });
});

describe("toWholePlan", () => {
  it("keeps the previewed days and puts the app's note text into the exercise comment", () => {
    const plan = readyPlan("home");
    const placed = placeReadySessions({ start: "2026-03-02", weeks: plan.weeks, runs: [], races: [], weekdays: null, taken: [] });
    const sessions = scheduleReadyPlan(plan, placed.days);
    const whole = toWholePlan(plan, sessions, "Siła w domu", "2026-03-02", [], (notes) => notes.join(","));
    expect(whole.sessions.map((s) => s.plannedOn)).toEqual(sessions.map((s) => s.date));
    expect(whole.sessions[0]?.items.map((i) => i.coach_comment)).toEqual(sessions[0]?.rows.map((r) => r.notes.join(",")));
  });
});
