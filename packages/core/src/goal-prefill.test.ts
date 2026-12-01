import { describe, expect, it } from "vitest";
import { GOAL_ICS_MIN_WEEKS } from "./goal-ics";
import { goalDistanceForRace, goalPlanHref, parseGoalPrefill } from "./goal-prefill";

describe("goalDistanceForRace", () => {
  it("wybiera najdłuższy dystans obsługiwany przez kreator", () => {
    expect(goalDistanceForRace([21.0975, 10])).toBe("21.0975");
    expect(goalDistanceForRace([5, 10])).toBe("10");
    expect(goalDistanceForRace([5])).toBe("5");
  });
  it("zwraca null, gdy kreator nie zna żadnego dystansu (np. maraton)", () => {
    expect(goalDistanceForRace([42.195])).toBeNull();
    expect(goalDistanceForRace([])).toBeNull();
  });
});

describe("goalPlanHref", () => {
  it("podstawia datę i dystans", () => {
    expect(goalPlanHref("2027-04-18", [21.0975, 10])).toBe("/plan-na-cel?data=2027-04-18&dystans=21.0975");
  });
  it("bez znanego dystansu daje samą datę", () => {
    expect(goalPlanHref("2027-04-18", [42.195])).toBe("/plan-na-cel?data=2027-04-18");
    expect(goalPlanHref("2027-04-18")).toBe("/plan-na-cel?data=2027-04-18");
  });
  it("odrzuca nieistniejącą datę", () => {
    expect(goalPlanHref("2027-02-30")).toBeNull();
    expect(goalPlanHref("jutro")).toBeNull();
  });
});

describe("parseGoalPrefill", () => {
  const today = "2026-11-30";
  it("odczytuje poprawną datę i dystans (odwrotność goalPlanHref)", () => {
    const href = goalPlanHref("2027-04-18", [10])!;
    const q = new URL(href, "https://x.example").searchParams;
    expect(parseGoalPrefill({ data: q.get("data"), dystans: q.get("dystans") }, today)).toEqual({ date: "2027-04-18", distance: "10" });
  });
  it("pomija datę bliższą niż minimum kreatora, ale zostawia dystans", () => {
    expect(GOAL_ICS_MIN_WEEKS * 7).toBe(42);
    expect(parseGoalPrefill({ data: "2027-01-10", dystans: "5" }, today)).toEqual({ distance: "5" }); // 41 dni
    expect(parseGoalPrefill({ data: "2027-01-11" }, today)).toEqual({ date: "2027-01-11" }); // dokładnie 42 dni
  });
  it("ignoruje śmieci z adresu", () => {
    expect(parseGoalPrefill({ data: "<script>", dystans: "42" }, today)).toEqual({});
    expect(parseGoalPrefill({ data: null, dystans: null }, today)).toEqual({});
    expect(parseGoalPrefill({ data: "2027-13-01" }, today)).toEqual({});
  });
});
