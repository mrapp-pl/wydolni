import { describe, expect, it } from "vitest";
import { warsawHour } from "./activity-model";
import { mealTypeForHour } from "./meals";

describe("mealTypeForHour boundaries", () => {
  it("breakfast until 9:59, second breakfast from 10:00", () => {
    expect(mealTypeForHour(9)).toBe("breakfast");
    expect(mealTypeForHour(10)).toBe("second_breakfast");
  });
  it("second breakfast until 11:59, lunch from 12:00", () => {
    expect(mealTypeForHour(11)).toBe("second_breakfast");
    expect(mealTypeForHour(12)).toBe("lunch");
  });
  it("lunch until 15:59, dinner from 16:00", () => {
    expect(mealTypeForHour(15)).toBe("lunch");
    expect(mealTypeForHour(16)).toBe("dinner");
  });
  it("dinner until 20:59, snack from 21:00 and at night", () => {
    expect(mealTypeForHour(20)).toBe("dinner");
    expect(mealTypeForHour(21)).toBe("snack");
    expect(mealTypeForHour(0)).toBe("breakfast");
  });
});

describe("warsawHour", () => {
  it("uses winter (UTC+1) and summer (UTC+2) offsets", () => {
    expect(warsawHour(new Date("2026-12-02T08:30:00Z"))).toBe(9);
    expect(warsawHour(new Date("2026-07-02T08:30:00Z"))).toBe(10);
  });
  it("rolls over midnight in Warsaw, not in UTC", () => {
    expect(warsawHour(new Date("2026-12-02T23:30:00Z"))).toBe(0);
  });
  it("returns null for an invalid date", () => {
    expect(warsawHour(new Date("nope"))).toBeNull();
  });
});
