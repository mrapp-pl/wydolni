import { describe, expect, it } from "vitest";
import { garminActivityType } from "./activity-garmin";

describe("garminActivityType", () => {
  it("maps running variants", () => {
    expect(garminActivityType("running")).toBe("run");
    expect(garminActivityType("track_running")).toBe("run");
    expect(garminActivityType("treadmill_running")).toBe("treadmill");
    expect(garminActivityType("indoor_running")).toBe("treadmill");
    expect(garminActivityType("trail_running")).toBe("trail_run");
  });
  it("maps walking, hiking, cycling, swimming and strength", () => {
    expect(garminActivityType("walking")).toBe("walk");
    expect(garminActivityType("hiking")).toBe("hike");
    expect(garminActivityType("mountain_biking")).toBe("ride");
    expect(garminActivityType("indoor_cycling")).toBe("ride");
    expect(garminActivityType("lap_swimming")).toBe("swim");
    expect(garminActivityType("strength_training")).toBe("strength");
  });
  it("normalises case and separators", () => {
    expect(garminActivityType(" Trail-Running ")).toBe("trail_run");
    expect(garminActivityType("TREADMILL RUNNING")).toBe("treadmill");
  });
  it("falls back to other for unknown or non-string input", () => {
    expect(garminActivityType("yoga")).toBe("other");
    expect(garminActivityType("")).toBe("other");
    expect(garminActivityType(undefined)).toBe("other");
    expect(garminActivityType(42)).toBe("other");
    expect(garminActivityType("__proto__")).toBe("other");
  });
});
