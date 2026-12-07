import { describe, expect, it } from "vitest";
import { yesterdayNudge } from "./yesterday-nudge";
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
