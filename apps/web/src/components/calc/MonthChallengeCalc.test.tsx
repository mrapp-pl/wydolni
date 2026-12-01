import { describe, expect, it } from "vitest";
import { monthDate } from "./MonthChallengeCalc";

describe("monthDate — najbliższe wystąpienie miesiąca", () => {
  it("bieżący i przyszłe miesiące zostają w tym roku", () => {
    expect(monthDate(12, "2026-11-30")).toBe("2026-12-01");
    expect(monthDate(11, "2026-11-30")).toBe("2026-11-01");
  });
  it("miniony miesiąc przechodzi na następny rok (styczeń w grudniu)", () => {
    expect(monthDate(1, "2026-12-05")).toBe("2027-01-01");
    expect(monthDate(2, "2026-11-30")).toBe("2027-02-01");
  });
});
