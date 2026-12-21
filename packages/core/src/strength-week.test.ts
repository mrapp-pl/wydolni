import { describe, expect, it } from "vitest";
import { removeWeek, type WeekRemovalSession } from "./strength-week";

const s = (id: string, week: number, exerciseCount = 3, extra: Partial<WeekRemovalSession> = {}): WeekRemovalSession => ({ id, week, exerciseCount, hasLogs: false, ...extra });
const four = [s("a1", 1), s("b1", 1), s("a2", 2), s("b2", 2), s("a3", 3), s("a4", 4)];

describe("removeWeek", () => {
  it("removes the first week and shifts every later one down", () => {
    const r = removeWeek(4, four, 1);
    expect(r.removeSessionIds).toEqual(["a1", "b1"]);
    expect(r.renumber).toEqual([{ id: "a2", week: 1 }, { id: "b2", week: 1 }, { id: "a3", week: 2 }, { id: "a4", week: 3 }]);
    expect(r.weeks).toBe(3);
    expect(r.sessionCount).toBe(2);
    expect(r.exerciseCount).toBe(6);
    expect(r.blocked).toBe(false);
  });

  it("removes a middle week without leaving a gap", () => {
    const r = removeWeek(4, four, 2);
    expect(r.removeSessionIds).toEqual(["a2", "b2"]);
    expect(r.renumber).toEqual([{ id: "a3", week: 2 }, { id: "a4", week: 3 }]);
    expect(r.weeks).toBe(3);
  });

  it("removes the last week without renumbering", () => {
    const r = removeWeek(4, four, 4);
    expect(r.removeSessionIds).toEqual(["a4"]);
    expect(r.renumber).toEqual([]);
    expect(r.weeks).toBe(3);
  });

  it("removing the only week leaves an empty program of one week", () => {
    const r = removeWeek(1, [s("a1", 1)], 1);
    expect(r.removeSessionIds).toEqual(["a1"]);
    expect(r.renumber).toEqual([]);
    expect(r.weeks).toBe(1);
    expect(r.blocked).toBe(false);
  });

  it("uses the highest week when `weeks` is behind the sessions", () => {
    expect(removeWeek(2, [s("a1", 1), s("a3", 3)], 1).weeks).toBe(2);
  });

  it("removes an empty week that has no sessions and renumbers the rest", () => {
    const r = removeWeek(3, [s("a1", 1), s("a3", 3)], 2);
    expect(r.removeSessionIds).toEqual([]);
    expect(r.renumber).toEqual([{ id: "a3", week: 2 }]);
    expect(r.weeks).toBe(2);
    expect(r.blocked).toBe(false);
  });

  it("blocks a week with athlete logs but still reports what would go", () => {
    const r = removeWeek(4, [s("a1", 1), s("a2", 2, 3, { hasLogs: true })], 2);
    expect(r.hasLogs).toBe(true);
    expect(r.blocked).toBe(true);
    expect(r.removeSessionIds).toEqual(["a2"]);
  });

  it("ignores logs in other weeks", () => {
    expect(removeWeek(4, [s("a1", 1, 3, { hasLogs: true }), s("a2", 2)], 2).blocked).toBe(false);
  });

  it("removes the accessory block with the week but does not count it as a training", () => {
    const r = removeWeek(2, [s("a1", 1), s("acc1", 1, 2, { accessory: true }), s("a2", 2)], 1);
    expect(r.removeSessionIds).toEqual(["a1", "acc1"]);
    expect(r.sessionCount).toBe(1);
    expect(r.exerciseCount).toBe(5);
  });

  it("blocks a week that does not exist", () => {
    expect(removeWeek(2, [s("a1", 1)], 5)).toMatchObject({ blocked: true, weeks: 2, removeSessionIds: [] });
  });
});
