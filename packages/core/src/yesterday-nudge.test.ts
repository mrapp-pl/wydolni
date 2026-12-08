import { describe, expect, it } from "vitest";
import { gapsFromRows, gapsToFill, yesterdayNudge } from "./yesterday-nudge";
import { addDays } from "./calendar";

const today = "2026-12-07";

describe("yesterdayNudge", () => {
  it("shows when yesterday is empty and 3+ of the last 7 days are logged", () => {
    const r = yesterdayNudge({ today, loggedDays: ["2026-12-05", "2026-12-04", "2026-12-02"] });
    expect(r).toEqual({ show: true, date: "2026-12-06" });
  });
  it("does not show for 0, 1 or 2 logged days (new or casual users)", () => {
    expect(yesterdayNudge({ today, loggedDays: [] }).show).toBe(false);
    expect(yesterdayNudge({ today, loggedDays: ["2026-12-05"] }).show).toBe(false);
    expect(yesterdayNudge({ today, loggedDays: ["2026-12-05", "2026-12-04"] }).show).toBe(false);
  });
  it("does not show when yesterday already has food", () => {
    expect(yesterdayNudge({ today, loggedDays: ["2026-12-06", "2026-12-05", "2026-12-04"] }).show).toBe(false);
  });
  it("ignores today's partial log and days outside the 7-day window", () => {
    expect(yesterdayNudge({ today, loggedDays: [today, "2026-12-05", "2026-12-04"] }).show).toBe(false);
    expect(yesterdayNudge({ today, loggedDays: ["2026-11-29", "2026-11-28", "2026-12-05", "2026-12-04"] }).show).toBe(false);
  });
  it("counts each day once", () => {
    expect(yesterdayNudge({ today, loggedDays: ["2026-12-05", "2026-12-05", "2026-12-05"] }).show).toBe(false);
  });
  it("stays hidden for a dismissed date and returns the next day", () => {
    const logged = ["2026-12-05", "2026-12-04", "2026-12-03"];
    expect(yesterdayNudge({ today, loggedDays: logged, dismissedDate: "2026-12-06" }).show).toBe(false);
    expect(yesterdayNudge({ today: "2026-12-08", loggedDays: logged, dismissedDate: "2026-12-06" })).toEqual({ show: true, date: "2026-12-07" });
  });
  it("rolls over month and year boundaries", () => {
    const r = yesterdayNudge({ today: "2027-01-01", loggedDays: ["2026-12-30", "2026-12-29", "2026-12-28"] });
    expect(r).toEqual({ show: true, date: "2026-12-31" });
  });
});

describe("yesterdayNudge window", () => {
  it("counts exactly the seven days before today (the window clients load), across a month boundary", () => {
    const day = "2026-12-03";
    const window = Array.from({ length: 7 }, (_, i) => addDays(day, -(i + 1)));
    expect(window[0]).toBe("2026-12-02");
    expect(window[6]).toBe("2026-11-26");
    expect(yesterdayNudge({ today: day, loggedDays: window.slice(1, 4) }).show).toBe(true);
    expect(yesterdayNudge({ today: day, loggedDays: [...window.slice(1, 3), "2026-11-25"] }).show).toBe(false);
  });
});

describe("gapsToFill", () => {
  const empty = { nutrition: [], weight: [], sleep: [] };
  const food = ["2026-12-06", "2026-12-05", "2026-12-04", "2026-12-02"];
  it("returns nothing for a new or casual user (no kind logged on 3 of 7 days)", () => {
    expect(gapsToFill({ today, logged: empty })).toEqual([]);
    expect(gapsToFill({ today, logged: { ...empty, nutrition: ["2026-12-06", "2026-12-05"] } })).toEqual([]);
  });
  it("lists the newest missing days first, at most 3, never today", () => {
    const r = gapsToFill({ today, logged: { ...empty, nutrition: [today, "2026-12-06", "2026-12-05", "2026-12-04", "2026-12-01"] } });
    expect(r.map((g) => g.date)).toEqual(["2026-12-03", "2026-12-02", "2026-11-30"]);
    expect(r.every((g) => g.missing.join() === "nutrition")).toBe(true);
  });
  it("asks only for kinds the user habitually logs, in a fixed order", () => {
    const logged = { nutrition: food, weight: ["2026-12-06", "2026-12-05", "2026-12-03"], sleep: ["2026-12-06"] };
    const r = gapsToFill({ today, logged });
    expect(r[0]).toEqual({ date: "2026-12-04", missing: ["weight"] });
    expect(r.flatMap((g) => g.missing)).not.toContain("sleep");
    expect(gapsToFill({ today, logged: { ...logged, weight: [] } })[0]?.missing).toEqual(["nutrition"]);
  });
  it("skips fully logged days", () => {
    const all = ["2026-12-06", "2026-12-05", "2026-12-04", "2026-12-03", "2026-12-02", "2026-12-01", "2026-11-30"];
    expect(gapsToFill({ today, logged: { nutrition: all, weight: all, sleep: all } })).toEqual([]);
  });
  it("never lists days before `since`", () => {
    const r = gapsToFill({ today, logged: { ...empty, nutrition: food }, since: "2026-12-03" });
    expect(r.map((g) => g.date)).toEqual(["2026-12-03"]);
  });
  it("stays hidden for the day it was dismissed and returns the next day", () => {
    const logged = { ...empty, nutrition: food };
    expect(gapsToFill({ today, logged, dismissedOn: today })).toEqual([]);
    expect(gapsToFill({ today: "2026-12-08", logged, dismissedOn: today }).length).toBeGreaterThan(0);
  });
  it("works across a year boundary", () => {
    const r = gapsToFill({ today: "2027-01-02", logged: { ...empty, nutrition: ["2027-01-01", "2026-12-31", "2026-12-30"] } });
    expect(r[0]?.date).toBe("2026-12-29");
  });
});

describe("gapsFromRows", () => {
  const meals = ["2026-12-06", "2026-12-05", "2026-12-03", "2026-12-02"].map((day) => ({ day }));
  it("lists days missing food, from meal rows only (no health rows without consent)", () => {
    const r = gapsFromRows({ today, rows: { meals, wellness: [] } });
    expect(r).toEqual([{ date: "2026-12-04", missing: ["nutrition"] }, { date: "2026-12-01", missing: ["nutrition"] }, { date: "2026-11-30", missing: ["nutrition"] }]);
  });
  it("counts weight and sleep only when the value is present", () => {
    const wellness = ["2026-12-06", "2026-12-05", "2026-12-04"].map((day) => ({ day, weight_kg: 70, sleep_minutes: null }));
    const r = gapsFromRows({ today, rows: { meals: [...meals, { day: "2026-12-04" }, { day: "2026-12-01" }], wellness } });
    expect(r[0]).toEqual({ date: "2026-12-03", missing: ["weight"] });
    expect(r.every((g) => !g.missing.includes("sleep"))).toBe(true);
  });
  it("is empty when dismissed today or nothing is habitual", () => {
    expect(gapsFromRows({ today, rows: { meals, wellness: [] }, dismissedOn: today })).toEqual([]);
    expect(gapsFromRows({ today, rows: { meals: [], wellness: [] } })).toEqual([]);
  });
});
