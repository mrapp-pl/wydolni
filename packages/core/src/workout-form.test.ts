import { describe, expect, it } from "vitest";
import { coachDayError, coachEditLock, coachRemoveLock, planSlot, readWorkoutAmount, sameWorkout, unitForTyped, workoutFormOf } from "./workout-form";

describe("workout form", () => {
  it("a day with a distance is edited in km, a time-only day in minutes, an empty day starts empty", () => {
    expect(workoutFormOf({ unit: "P4", km: 14.25, durationS: 3600 })).toEqual({ unit: "P4", kind: "km", amount: "14,3" });
    expect(workoutFormOf({ unit: null, km: 0, durationS: 1920 })).toEqual({ unit: "", kind: "min", amount: "32" });
    expect(workoutFormOf({ unit: "E1", km: 0, durationS: null })).toEqual({ unit: "E1", kind: "km", amount: "" });
  });

  it("reads km and whole minutes, refuses zero, text and values over the limit", () => {
    expect(readWorkoutAmount({ kind: "km", amount: "12,5" })).toEqual({ km: 12.5 });
    expect(readWorkoutAmount({ kind: "min", amount: "45" })).toEqual({ durationS: 2700 });
    for (const amount of ["", "0", "-5", "abc", "100,1"]) expect(readWorkoutAmount({ kind: "km", amount })).toBeNull();
    for (const amount of ["0", "45,5", "1441"]) expect(readWorkoutAmount({ kind: "min", amount })).toBeNull();
  });

  it("an untouched form is not a change, also when the shown km are rounded", () => {
    const shown = workoutFormOf({ unit: "P4", km: 14.25, durationS: null });
    expect(sameWorkout(shown, { ...shown })).toBe(true);
    expect(sameWorkout(shown, { ...shown, amount: " 14.3 " })).toBe(true);
    expect(sameWorkout(shown, { ...shown, amount: "14" })).toBe(false);
    expect(sameWorkout(shown, { ...shown, unit: "E1" })).toBe(false);
    expect(sameWorkout(shown, { ...shown, kind: "min" })).toBe(false);
  });
});

describe("what a coach may change", () => {
  const day = { status: "planned", race: false, athleteNote: null } as const;

  it("a planned workout can be edited; a finished one and a race day cannot", () => {
    expect(coachEditLock(day)).toBeNull();
    for (const status of ["done", "changed", "skipped"] as const) expect(coachEditLock({ ...day, status })).toBe("finished");
    expect(coachEditLock({ ...day, race: true })).toBe("race");
    expect(coachEditLock({ ...day, ran: true })).toBe("finished");
  });

  it("a day with the athlete's note can be edited but not deleted", () => {
    const noted = { ...day, athleteNote: "Nogi ciężkie" };
    expect(coachEditLock(noted)).toBeNull();
    expect(coachRemoveLock(noted)).toBe("note");
    expect(coachRemoveLock(day)).toBeNull();
    expect(coachRemoveLock({ ...noted, status: "done" })).toBe("finished");
  });

  it("the date is from today to a year ahead; an unchanged past date stays valid", () => {
    expect(coachDayError("2026-12-22", "2026-12-22")).toBeNull();
    expect(coachDayError("2026-12-21", "2026-12-22")).toBe("past");
    expect(coachDayError("2026-12-21", "2026-12-22", "2026-12-21")).toBeNull();
    expect(coachDayError("2062-12-22", "2026-12-22")).toBe("far");
    expect(coachDayError("", "2026-12-22")).toBe("invalid");
    expect(coachDayError("2026-02-30", "2026-12-22")).toBe("invalid");
  });

  it("a workout goes after the others of its day and takes the phase of its week (Mon–Sun)", () => {
    const days = [
      { id: "a", day: "2026-12-22", position: 0, phase: "base" },
      { id: "b", day: "2026-12-22", position: 2, phase: "base" },
      { id: "c", day: "2026-12-28", position: 0, phase: "recovery" },
    ];
    expect(planSlot(days, "2026-12-22")).toEqual({ position: 3, phase: "base" });
    expect(planSlot(days, "2026-12-22", "b")).toEqual({ position: 1, phase: "base" });
    expect(planSlot(days, "2026-12-27")).toEqual({ position: 0, phase: "base" });
    expect(planSlot(days, "2027-01-03")).toEqual({ position: 0, phase: "recovery" });
    expect(planSlot(days, "2027-01-04")).toEqual({ position: 0, phase: null });
  });
});

describe("unitForTyped", () => {
  it("a whole code is that unit, also when a longer one starts the same", () => {
    expect(unitForTyped("E1")).toBe("E1");
    expect(unitForTyped("e10")).toBe("E10");
    expect(unitForTyped("p")).toBe("P1");
    expect(unitForTyped("x")).toBeNull();
    expect(unitForTyped("")).toBeNull();
  });
});
