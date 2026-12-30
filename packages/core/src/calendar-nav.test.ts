import { describe, expect, it } from "vitest";
import { dayKeyStep, isCurrentPeriod, isHorizontalDrag, neighbourDay, showTodayButton, swipeStep } from "./calendar-nav";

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

describe("day sheet stepping", () => {
  it("maps plain left/right arrows to a day step and ignores everything else", () => {
    expect(dayKeyStep("ArrowLeft")).toBe(-1);
    expect(dayKeyStep("ArrowRight")).toBe(1);
    expect(dayKeyStep("ArrowUp")).toBe(0);
    expect(dayKeyStep("a")).toBe(0);
    expect(dayKeyStep("ArrowLeft", { alt: true })).toBe(0);
    expect(dayKeyStep("ArrowRight", { shift: true })).toBe(0);
    expect(dayKeyStep("ArrowRight", { ctrl: true })).toBe(0);
    expect(dayKeyStep("ArrowRight", { meta: true })).toBe(0);
  });

  it("steps across month, year and DST boundaries by calendar day", () => {
    expect(neighbourDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(neighbourDay("2027-01-01", -1)).toBe("2026-12-31");
    expect(neighbourDay("2026-03-28", 1)).toBe("2026-03-29");
    expect(neighbourDay("2026-03-29", 1)).toBe("2026-03-30");
    expect(neighbourDay("2026-10-25", -1)).toBe("2026-10-24");
    expect(neighbourDay("2028-02-28", 1)).toBe("2028-02-29");
  });
});
