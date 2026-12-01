import { describe, expect, it } from "vitest";
import { formatDayLong } from "./format-day";

describe("formatDayLong", () => {
  it("formats a day in Polish long style", () => {
    expect(formatDayLong("2027-04-18")).toBe("18 kwietnia 2027");
    expect(formatDayLong("2026-11-30")).toBe("30 listopada 2026");
  });

  it("does not shift the day around year and month boundaries", () => {
    expect(formatDayLong("2027-01-01")).toBe("1 stycznia 2027");
    expect(formatDayLong("2028-02-29")).toBe("29 lutego 2028");
  });
});
