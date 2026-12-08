import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { comparableRuns, patternsCard, patternsRunsFrom, type PatternDay, type PatternRun } from "./patterns-card";

const START = "2026-01-01";

/** 60 days: sleep alternates 6/8 h; a run every day; pace follows sleep (more sleep -> faster) or is unrelated. */
function build(link: "linked" | "flat" | "few") {
  const days: PatternDay[] = [];
  const runs: PatternRun[] = [];
  const count = link === "few" ? 5 : 60;
  for (let i = 0; i < count; i++) {
    const day = addDays(START, i);
    const sleep = 6 + ((i * 7) % 5) * 0.5; // 6..8 in a non-monotone order
    days.push({ day, sleepHours: sleep });
    const pace = link === "linked" ? 360 - (sleep - 6) * 10 : 330 + ((i * 3) % 4);
    runs.push({ date: addDays(day, 1), distanceKm: 5, durationS: pace * 5 });
  }
  return { days, runs };
}

describe("patternsCard", () => {
  it("reports insufficient data with the counts for the neutral line", () => {
    const { days, runs } = build("few");
    const [sleep, intake] = patternsCard(days, runs);
    expect(sleep).toMatchObject({ kind: "sleepPace", state: "insufficient", n: 5, minPairs: 21 });
    expect(intake).toMatchObject({ kind: "intakeWeight", state: "insufficient", n: 0 });
  });

  it("shows a strong negative link only when sleep and pace move together enough", () => {
    const { days, runs } = build("linked");
    const [sleep] = patternsCard(days, runs);
    expect(sleep!.state).toBe("shown");
    expect(sleep!.direction).toBe("negative");
    expect(sleep!.strength).toBe("strong");
  });

  it("calls an unrelated series negligible, with no direction", () => {
    const { days, runs } = build("flat");
    const [sleep] = patternsCard(days, runs);
    expect(sleep!.state).toBe("none");
    expect(sleep!.direction).toBe("none");
    expect(sleep!.strength).toBeNull();
  });

  it("has nothing for intake vs weight without kcal entries (e.g. no nutrition consent)", () => {
    const { days, runs } = build("linked");
    expect(patternsCard(days, runs)[1]!.state).toBe("insufficient");
  });

  it("returns neutral items for no data at all", () => {
    expect(patternsCard([], []).map((p) => p.state)).toEqual(["insufficient", "insufficient"]);
  });
});

describe("comparableRuns", () => {
  it("drops short runs, ultra-long runs and efforts far from the median pace", () => {
    const runs: PatternRun[] = [
      { date: "2026-02-01", distanceKm: 5, durationS: 1800 }, // 360 s/km
      { date: "2026-02-02", distanceKm: 6, durationS: 2160 }, // 360
      { date: "2026-02-03", distanceKm: 5, durationS: 1900 }, // 380
      { date: "2026-02-04", distanceKm: 1, durationS: 300 }, // too short
      { date: "2026-02-05", distanceKm: 30, durationS: 10800 }, // too long
      { date: "2026-02-06", distanceKm: 5, durationS: 1100 }, // 220: race-like
    ];
    expect(comparableRuns(runs).map((r) => r.day)).toEqual(["2026-02-01", "2026-02-02", "2026-02-03"]);
  });
});

describe("patternsRunsFrom", () => {
  it("returns the first day of a history window ending today", () => {
    expect(patternsRunsFrom("2026-12-08", 1)).toBe("2026-12-08");
    expect(patternsRunsFrom("2026-12-08", 90)).toBe(addDays("2026-12-08", -89));
    expect(patternsRunsFrom("2026-03-01", 30)).toBe("2026-01-31");
  });
});
