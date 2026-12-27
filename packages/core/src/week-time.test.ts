import { describe, expect, it } from "vitest";
import { weekTimeByKind } from "./week-time";

const monday = "2026-12-14";
const a = (date: string, sport: string, minutes: number) => ({ date, sport, durationS: minutes * 60 });

describe("weekTimeByKind (#2152)", () => {
  it("sums the journal by kind within the week; walks and rides are other", () => {
    const journal = [a("2026-12-14", "run", 50), a("2026-12-16", "trail_run", 70), a("2026-12-17", "treadmill", 30), a("2026-12-18", "ride", 45), a("2026-12-20", "walk", 30), a("2026-12-13", "ride", 60), a("2026-12-21", "run", 60)];
    expect(weekTimeByKind(journal, [], monday)).toEqual([{ kind: "run", minutes: 150 }, { kind: "other", minutes: 75 }]);
  });

  it("adds module sessions, but the same day logged in the journal counts once", () => {
    const journal = [a("2026-12-15", "run", 40), a("2026-12-16", "strength", 50)];
    const module = [a("2026-12-16", "strength", 45), a("2026-12-18", "strength", 30), a("2026-12-22", "strength", 30)];
    expect(weekTimeByKind(journal, module, monday)).toEqual([{ kind: "run", minutes: 40 }, { kind: "strength", minutes: 80 }]);
  });

  it("is null for an empty week, a single kind and unusable durations", () => {
    expect(weekTimeByKind([], [], monday)).toBeNull();
    expect(weekTimeByKind([a("2026-12-15", "run", 40), a("2026-12-17", "run", 60)], [], monday)).toBeNull();
    expect(weekTimeByKind([a("2026-12-15", "run", 40), a("2026-12-16", "ride", Number.NaN), a("2026-12-17", "swim", 0)], [], monday)).toBeNull();
  });
});
