import { describe, expect, it } from "vitest";
import { isCurrentPeriod, isHorizontalDrag, showTodayButton, swipeStep } from "./calendar-nav";

describe("calendar navigation", () => {
  it("hides Today while the current month is shown, shows it elsewhere", () => {
    expect(showTodayButton("month", "2026-12-24", "2026-12-07")).toBe(false);
    expect(showTodayButton("month", "2026-11-30", "2026-12-07")).toBe(true);
    expect(showTodayButton("month", "2027-12-07", "2026-12-07")).toBe(true);
  });

  it("detects the current month across a year boundary", () => {
    expect(isCurrentPeriod("month", "2027-01-31", "2027-01-01")).toBe(true);
    expect(isCurrentPeriod("month", "2026-12-31", "2027-01-01")).toBe(false);
  });

  it("week view: the current ISO week (Monday start) counts, also across a month boundary", () => {
    // 2026-12-28 (Mon) .. 2027-01-03 (Sun) is one week
    expect(isCurrentPeriod("week", "2027-01-03", "2026-12-28")).toBe(true);
    expect(isCurrentPeriod("week", "2027-01-04", "2026-12-28")).toBe(false);
    expect(showTodayButton("week", "2026-12-07", "2026-12-09")).toBe(false);
  });

  it("maps swipes to steps: left = next, right = previous", () => {
    expect(swipeStep(-120, 10)).toBe(1);
    expect(swipeStep(120, -10)).toBe(-1);
  });

  it("ignores short, diagonal and invalid swipes", () => {
    expect(swipeStep(-40, 0)).toBe(0);
    expect(swipeStep(-100, 90)).toBe(0);
    expect(swipeStep(Number.NaN, 0)).toBe(0);
  });

  it("claims a drag only when it is clearly horizontal", () => {
    expect(isHorizontalDrag(20, 4)).toBe(true);
    expect(isHorizontalDrag(5, 1)).toBe(false);
    expect(isHorizontalDrag(20, 18)).toBe(false);
  });
});
