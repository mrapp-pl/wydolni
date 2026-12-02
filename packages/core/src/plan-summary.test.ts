import { describe, expect, it } from "vitest";
import { planSummary, planSummaryText } from "./plan-summary";

const plan = ["2026-10-05", "2026-10-07", "2026-10-12", "2026-10-14"].map((date) => ({ date, status: "planned" }));

describe("planSummary", () => {
  it("brak planu → null", () => {
    expect(planSummary([], [], "2026-12-01")).toBeNull();
    expect(planSummary([{ date: "2026-10-05", status: "skipped" }], [], "2026-12-01")).toBeNull();
  });

  it("plan niedokończony (ostatni dzień dziś albo w przyszłości) → null", () => {
    expect(planSummary(plan, [], "2026-10-14")).toBeNull();
    expect(planSummary(plan, [], "2026-10-10")).toBeNull();
  });

  it("brak treningów po zakończeniu planu → zera", () => {
    expect(planSummary(plan, [], "2026-10-15")).toEqual({ runs: 0, totalKm: 0, longestKm: 0, weekStreak: 0, plannedDone: 0, plannedTotal: 4 });
  });

  it("liczy biegi w oknie planu, sumuje dzień, serię tygodni i wykonane dni", () => {
    const runs = [
      { date: "2026-10-05", distanceKm: 3 },
      { date: "2026-10-05", distanceKm: 2 },
      { date: "2026-10-08", distanceKm: 6.25 },
      { date: "2026-10-13", distanceKm: 4 },
      { date: "2026-09-30", distanceKm: 40 }, // przed planem
      { date: "2026-10-20", distanceKm: 40 }, // po planie
    ];
    const s = planSummary(plan, runs, "2026-10-20");
    expect(s).toEqual({ runs: 3, totalKm: 15.3, longestKm: 6.3, weekStreak: 2, plannedDone: 1, plannedTotal: 4 });
  });

  it("seria przerwana pustym tygodniem liczy najdłuższy odcinek", () => {
    const days = ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"].map((date) => ({ date, status: "planned" }));
    const runs = [
      { date: "2026-10-05", distanceKm: 5 },
      { date: "2026-10-19", distanceKm: 5 },
      { date: "2026-10-26", distanceKm: 5 },
    ];
    expect(planSummary(days, runs, "2026-11-01")?.weekStreak).toBe(2);
  });
});

describe("planSummaryText", () => {
  it("mieści się w jednym SMS-ie i linkuje do /plan-na-cel", () => {
    const text = planSummaryText({ runs: 120, totalKm: 1234.5, longestKm: 42.2, weekStreak: 20, plannedDone: 100, plannedTotal: 110 });
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.endsWith("https://www.wydolni.pl/plan-na-cel")).toBe(true);
    expect(text).toContain("1234,5 km");
  });

  it.each([
    [1, "1 bieg,"],
    [2, "2 biegi,"],
    [5, "5 biegów,"],
    [22, "22 biegi,"],
  ])("uses the correct Polish form for %i runs", (runs, expected) => {
    const text = planSummaryText({ runs, totalKm: 10, longestKm: 5, weekStreak: 1, plannedDone: 1, plannedTotal: 1 });
    expect(text).toContain(expected);
    expect(text.length).toBeLessThanOrEqual(160);
  });
});
