import { describe, expect, it } from "vitest";
import { dayMark } from "./WeekStrip";

const day = (over = {}) => ({ date: "2026-12-02", plannedKm: 0, doneKm: 0, isToday: false, missed: false, mealsLogged: false, trained: false, sessions: [], strength: [], free: false, ...over });

describe("WeekStrip dayMark", () => {
  it("gives one distinct mark per state", () => {
    expect(dayMark(day({ plannedKm: 8, doneKm: 8 }))).toBe("done");
    expect(dayMark(day({ doneKm: 4 }))).toBe("done");
    expect(dayMark(day({ plannedKm: 8, missed: true }))).toBe("missed");
    expect(dayMark(day({ plannedKm: 8 }))).toBe("planned");
    expect(dayMark(day())).toBe("none");
    expect(dayMark(day({ trained: true }))).toBe("done");
    expect(dayMark(day({ trained: true, plannedKm: 8, missed: true }))).toBe("missed");
  });
});
