import { describe, expect, it } from "vitest";
import { defaultModules, effectiveModules, isModuleVisible, isStrengthOn, normalizeModules, toggleModule } from "./app-modules";

describe("app modules", () => {
  it("derives defaults from the account type", () => {
    expect(defaultModules("runner")).toEqual(["running"]);
    expect(defaultModules("lifestyle")).toEqual(["nutrition"]);
    expect(defaultModules("both")).toEqual(["running", "nutrition"]);
    expect(defaultModules(null)).toEqual(["running", "nutrition"]);
  });
  it("normalizes untrusted input", () => {
    expect(normalizeModules(["coach", "running", "running", "bogus", 3])).toEqual(["running", "coach"]);
    expect(normalizeModules([])).toEqual([]);
    expect(normalizeModules("running")).toBeNull();
    expect(normalizeModules(null)).toBeNull();
  });
  it("toggles keeping a stable order", () => {
    expect(toggleModule(["running"], "strength", true)).toEqual(["running", "strength"]);
    expect(toggleModule(["strength", "running"], "running", false)).toEqual(["strength"]);
    expect(toggleModule(["running"], "running", true)).toEqual(["running"]);
  });
  it("uses the choice, else the account-type default", () => {
    expect(effectiveModules(["strength"], "runner")).toEqual(["strength"]);
    expect(effectiveModules([], "runner")).toEqual([]);
    expect(effectiveModules(null, "lifestyle")).toEqual(["nutrition"]);
  });
  it("shows module-less items always and module items only when on", () => {
    expect(isModuleVisible([], undefined)).toBe(true);
    expect(isModuleVisible(["running"], "strength")).toBe(false);
    expect(isModuleVisible(["running", "strength"], "strength")).toBe(true);
  });
  it("keeps strength entry points hidden until the module is chosen, for every account type", () => {
    for (const type of ["runner", "lifestyle", "both", null] as const) {
      expect(isModuleVisible(effectiveModules(null, type), "strength")).toBe(false);
      expect(isModuleVisible(effectiveModules(["strength"], type), "strength")).toBe(true);
    }
    // switching off only hides: the same list without the module hides it again
    expect(isModuleVisible(toggleModule(["strength"], "strength", false), "strength")).toBe(false);
  });
});

describe("isStrengthOn", () => {
  it("the person's own choice or a plan from a coach", () => {
    expect(isStrengthOn(["running", "strength"], false)).toBe(true);
    expect(isStrengthOn(["running"], true)).toBe(true);
    expect(isStrengthOn(null, true)).toBe(true);
    expect(isStrengthOn(["running"], false)).toBe(false);
    expect(isStrengthOn(null, false)).toBe(false);
  });
});

describe("isModuleOn", () => {
  it("is off without a choice and for modules not picked, on for picked ones", async () => {
    const { isModuleOn } = await import("./app-modules");
    expect(isModuleOn(null, "strength")).toBe(false);
    expect(isModuleOn(undefined, "strength")).toBe(false);
    expect(isModuleOn(["running", "nutrition"], "strength")).toBe(false);
    expect(isModuleOn(["running", "strength"], "strength")).toBe(true);
  });
});
