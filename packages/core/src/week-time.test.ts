import { describe, expect, it } from "vitest";
import { formatHoursMinutes } from "./time";
import { weekTimeByKind } from "./week-time";

const MON = "2026-12-14";
const a = (date: string, sport: string, minutes: number) => ({ date, sport, durationS: minutes * 60 });

describe("weekTimeByKind", () => {
  it("groups journal activities by kind within the week", () => {
    const journal = [a("2026-12-14", "run", 50), a("2026-12-16", "trail_run", 70), a("2026-12-17", "treadmill", 30), a("2026-12-18", "ride", 45), a("2026-12-20", "walk", 30), a("2026-12-13", "run", 60), a("2026-12-21", "run", 60)];
    expect(weekTimeByKind(journal, [], MON)).toEqual({ run: 150, strength: 0, other: 75 });
  });

  it("adds strength-module sessions, but a journal strength day keeps only the journal entry", () => {
    const journal = [a("2026-12-15", "run", 40), a("2026-12-16", "strength", 50)];
    const module = [{ date: "2026-12-16", durationS: 45 * 60 }, { date: "2026-12-18", durationS: 30 * 60 }, { date: "2026-12-22", durationS: 30 * 60 }];
    expect(weekTimeByKind(journal, module, MON)).toEqual({ run: 40, strength: 80, other: 0 });
  });

  it("only module sessions still make a line; an empty or zero-time week is null", () => {
    expect(weekTimeByKind([], [{ date: "2026-12-18", durationS: 1800 }], MON)).toEqual({ run: 0, strength: 30, other: 0 });
    expect(weekTimeByKind([], [], MON)).toBeNull();
    expect(weekTimeByKind([a("2026-12-15", "run", 0), { date: "2026-12-15", sport: "run", durationS: Number.NaN }], [], MON)).toBeNull();
  });
});

describe("formatHoursMinutes", () => {
  it("formats whole minutes without carrying 60", () => {
    const nb = (text: string) => text.replace(/ /g, "\u00a0");
    expect(formatHoursMinutes(45)).toBe(nb("45 min"));
    expect(formatHoursMinutes(60)).toBe(nb("1 h"));
    expect(formatHoursMinutes(250)).toBe(nb("4 h 10 min"));
    expect(formatHoursMinutes(119.6)).toBe(nb("2 h"));
    expect(formatHoursMinutes(0)).toBe(nb("0 min"));
    expect(formatHoursMinutes(-1)).toBe("--");
    expect(formatHoursMinutes(Number.NaN)).toBe("--");
  });
});
