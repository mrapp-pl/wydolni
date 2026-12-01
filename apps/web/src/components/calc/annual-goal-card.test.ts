import { describe, expect, it } from "vitest";
import { annualGoalCard } from "./annual-goal-card";

const q = (s: string) => new URLSearchParams(s);

describe("annualGoalCard", () => {
  it("liczy rozkład celu na tydzień i bieg", () => {
    expect(annualGoalCard(q("goal=1000&year=2027&runs=3"))).toEqual({
      headline: "1000 km w 2027",
      perWeek: "19,2 km tygodniowo",
      perRun: "3 biegi w tygodniu po 6,4 km",
    });
  });
  it("domyślnie 3 biegi, przecinek dziesiętny i poprawna odmiana", () => {
    expect(annualGoalCard(q("goal=850,5"))?.headline).toBe("850,5 km w 2027");
    expect(annualGoalCard(q("goal=1000&runs=1"))?.perRun).toContain("1 bieg w");
    expect(annualGoalCard(q("goal=1000&runs=5"))?.perRun).toContain("5 biegow");
    expect(annualGoalCard(q("goal=1000&runs=12"))?.perRun).toContain("12 biegow");
  });
  it("brak lub zły cel → null", () => {
    expect(annualGoalCard(q(""))).toBeNull();
    expect(annualGoalCard(q("goal=abc"))).toBeNull();
    expect(annualGoalCard(q("goal=0"))).toBeNull();
    expect(annualGoalCard(q("goal=200000"))).toBeNull();
  });
  it("nieznany rok wraca do domyślnego", () => {
    expect(annualGoalCard(q("goal=1000&year=1999"))?.headline).toBe("1000 km w 2027");
  });
});
