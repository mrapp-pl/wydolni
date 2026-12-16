import { describe, expect, it } from "vitest";
import type { AppModule } from "./app-modules";
import { OBSERVATION_PRIORITY, type ObservationRule } from "./week-observations";
import { deltasForModules, OBSERVATION_MODULE, observationsForModules, TRENDS_CARD_MODULES, trendsCardVisible, type TrendsCard } from "./trends-modules";

const cards = Object.keys(TRENDS_CARD_MODULES) as TrendsCard[];
const obs = (...rules: ObservationRule[]) => rules.map((rule) => ({ rule }));
const runner: AppModule[] = ["running"];
const lifestyle: AppModule[] = ["nutrition"];
const strengthOnly: AppModule[] = ["strength"];
const both: AppModule[] = ["running", "nutrition"];

describe("Trends content by module (#2170)", () => {
  it("shows everything when no module choice is saved", () => {
    expect(cards.every((c) => trendsCardVisible(c, null))).toBe(true);
    expect(observationsForModules(obs(...OBSERVATION_PRIORITY), null)).toHaveLength(OBSERVATION_PRIORITY.length);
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

  it("strength only: no running and no eating cards", () => {
    expect(cards.filter((c) => trendsCardVisible(c, strengthOnly))).toEqual([]);
  });

  it("running and nutrition on: every card shows", () => {
    expect(cards.every((c) => trendsCardVisible(c, both))).toBe(true);
  });

  it("drops running notes without running and eating notes without nutrition; load, sleep and weight always stay", () => {
    const all = obs("VOLUME_DOWN", "LONG_RUN_DOMINATES", "CONSISTENT", "NUTRITION_UNDER", "WEEKEND_HIGHER", "LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS");
    expect(observationsForModules(all, strengthOnly).map((o) => o.rule)).toEqual(["LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS"]);
    expect(observationsForModules(all, lifestyle).map((o) => o.rule)).toEqual(["NUTRITION_UNDER", "WEEKEND_HIGHER", "LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS"]);
    expect(observationsForModules(all, runner).map((o) => o.rule)).toEqual(["VOLUME_DOWN", "LONG_RUN_DOMINATES", "CONSISTENT", "LOAD_STEADY", "SLEEP_SHORT", "WEIGHT_CHANGE", "NO_REST_DAYS"]);
  });

  it("filters week and month deltas the same way", () => {
    const deltas = [{ key: "runKm" as const }, { key: "sessions" as const }, { key: "kcal" as const }, { key: "sleepHours" as const }, { key: "weightKg" as const }];
    expect(deltasForModules(deltas, strengthOnly).map((d) => d.key)).toEqual(["sleepHours", "weightKg"]);
    expect(deltasForModules(deltas, lifestyle).map((d) => d.key)).toEqual(["kcal", "sleepHours", "weightKg"]);
  });
});

describe("long-run jump follows the running module (#2186)", () => {
  it("LONG_RUN_JUMP is a running observation", () => {
    expect(OBSERVATION_MODULE.LONG_RUN_JUMP).toBe("running");
  });
});
