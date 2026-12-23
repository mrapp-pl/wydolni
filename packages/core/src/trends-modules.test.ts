import { describe, expect, it } from "vitest";
import type { AppModule } from "./app-modules";
import { OBSERVATION_PRIORITY, trendsObservations, type ObservationRule } from "./week-observations";
import { deltasForModules, OBSERVATION_MODULE, observationAllowed, patternsForModules, TRENDS_CARD_MODULES, trendsCardVisible, weekLoadColumns, weekTimeForModules, type TrendsCard } from "./trends-modules";

const cards = Object.keys(TRENDS_CARD_MODULES) as TrendsCard[];
const allowed = (rules: readonly ObservationRule[], modules: AppModule[] | null) => rules.filter((r) => observationAllowed(r, modules));
const runner: AppModule[] = ["running"];
const lifestyle: AppModule[] = ["nutrition"];
const strengthOnly: AppModule[] = ["strength"];
const both: AppModule[] = ["running", "nutrition"];

describe("Trends content by module (#2170)", () => {
  it("shows everything when no module choice is saved", () => {
    expect(cards.every((c) => trendsCardVisible(c, null))).toBe(true);
    expect(allowed(OBSERVATION_PRIORITY, null)).toHaveLength(OBSERVATION_PRIORITY.length);
    expect(deltasForModules([{ key: "runKm" }, { key: "kcal" }], null)).toHaveLength(2);
  });

  it("runner: running cards on, eating cards off, the shared load/intake table stays", () => {
    expect(trendsCardVisible("weekConsistency", runner)).toBe(true);
    expect(trendsCardVisible("monthRecords", runner)).toBe(true);
    expect(trendsCardVisible("intakeWeight", runner)).toBe(false);
    expect(trendsCardVisible("kcalChart", runner)).toBe(false);
    expect(trendsCardVisible("weekLoadIntake", runner)).toBe(true);
  });

  it("lifestyle: running cards off, eating cards on", () => {
    expect(trendsCardVisible("volumeVsUsual", lifestyle)).toBe(false);
    expect(trendsCardVisible("easyRunEffort", lifestyle)).toBe(false);
    expect(trendsCardVisible("energyExpenditure", lifestyle)).toBe(true);
    expect(trendsCardVisible("weekLoadIntake", lifestyle)).toBe(true);
  });

  it("strength only: no running and no eating cards; the 8-week table stays for its strength column", () => {
    expect(cards.filter((c) => trendsCardVisible(c, strengthOnly))).toEqual(["weekLoadIntake"]);
    expect(weekLoadColumns(strengthOnly)).toEqual({ running: false, nutrition: false });
    expect(weekLoadColumns(runner)).toEqual({ running: true, nutrition: false });
    expect(weekLoadColumns(null)).toEqual({ running: true, nutrition: true });
  });

  it("running and nutrition on: every card shows", () => {
    expect(cards.every((c) => trendsCardVisible(c, both))).toBe(true);
  });

  it("drops running notes without running and eating notes without nutrition; load, sleep and weight always stay", () => {
    const all: ObservationRule[] = ["VOLUME_DOWN", "LONG_RUN_DOMINATES", "CONSISTENT", "NUTRITION_UNDER", "WEEKEND_HIGHER", "LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS"];
    expect(allowed(all, strengthOnly)).toEqual(["LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS"]);
    expect(allowed(all, lifestyle)).toEqual(["NUTRITION_UNDER", "WEEKEND_HIGHER", "LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS"]);
    expect(allowed(all, runner)).toEqual(["VOLUME_DOWN", "LONG_RUN_DOMINATES", "CONSISTENT", "LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS"]);
  });

  it("filters week and month deltas the same way", () => {
    const deltas = [{ key: "runKm" as const }, { key: "sessions" as const }, { key: "kcal" as const }, { key: "sleepHours" as const }, { key: "weightKg" as const }];
    expect(deltasForModules(deltas, strengthOnly).map((d) => d.key)).toEqual(["sleepHours", "weightKg"]);
    expect(deltasForModules(deltas, lifestyle).map((d) => d.key)).toEqual(["kcal", "sleepHours", "weightKg"]);
  });
});

describe("patternsForModules", () => {
  it("sleep vs pace needs running, intake vs weight needs nutrition, sleep vs energy always shows", () => {
    const all = [{ kind: "sleepPace" as const }, { kind: "intakeWeight" as const }, { kind: "sleepEnergy" as const }];
    expect(patternsForModules(all, null)).toHaveLength(3);
    expect(patternsForModules(all, strengthOnly).map((p) => p.kind)).toEqual(["sleepEnergy"]);
    expect(patternsForModules(all, runner).map((p) => p.kind)).toEqual(["sleepPace", "sleepEnergy"]);
  });
});

describe("weekTimeForModules", () => {
  const run = { kind: "run" as const, minutes: 150 };
  const gym = { kind: "strength" as const, minutes: 80 };
  const other = { kind: "other" as const, minutes: 45 };
  it("running time is not shown with running off", () => {
    expect(weekTimeForModules([run, gym, other], null)).toEqual([run, gym, other]);
    expect(weekTimeForModules([run, gym], runner)).toEqual([run, gym]);
    expect(weekTimeForModules([run, gym, other], strengthOnly)).toEqual([gym, other]);
  });
  it("one kind left is no comparison: no line", () => {
    expect(weekTimeForModules([run, gym], strengthOnly)).toBeNull();
    expect(weekTimeForModules(null, null)).toBeNull();
  });
});

describe("hidden notes do not take a place on the card", () => {
  it("a note below the top three moves up when running notes are off", () => {
    const today = "2026-12-16";
    const back = (n: number) => new Date(Date.UTC(2026, 11, 16 - n)).toISOString().slice(0, 10);
    const single = [30, 25, 20, 15, 10, 5, 3].map((n) => ({ date: back(n), distanceKm: 6 })).concat([{ date: back(1), distanceKm: 20 }]);
    const input = { days: [], runs: single.map((r) => ({ ...r, durationS: r.distanceKm * 360 })), singleRuns: single, today };
    const everything = trendsObservations(input).map((o) => o.rule);
    const withoutRunning = trendsObservations({ ...input, allow: (rule) => observationAllowed(rule, strengthOnly) }).map((o) => o.rule);
    expect(everything).toContain("LONG_RUN_JUMP");
    expect(withoutRunning.some((r) => OBSERVATION_MODULE[r] === "running")).toBe(false);
    expect(withoutRunning).toEqual(expect.arrayContaining(everything.filter((r) => OBSERVATION_MODULE[r] !== "running")));
  });
});

describe("long-run jump follows the running module (#2186)", () => {
  it("LONG_RUN_JUMP is a running observation", () => {
    expect(OBSERVATION_MODULE.LONG_RUN_JUMP).toBe("running");
  });
});
