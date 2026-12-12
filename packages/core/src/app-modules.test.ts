import { describe, expect, it } from "vitest";
import { defaultModules, effectiveModules, filterItemsByModules, isModuleVisible, normalizeModules, toggleModule } from "./app-modules";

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
  it("prefers an explicit choice over the account type, even an empty one", () => {
    expect(effectiveModules(["strength"], "runner")).toEqual(["strength"]);
    expect(effectiveModules([], "both")).toEqual([]);
    expect(effectiveModules(null, "lifestyle")).toEqual(["nutrition"]);
    expect(effectiveModules(undefined, null)).toEqual(["running", "nutrition"]);
  });
  it("keeps menu items whose module is on, and items without a module", () => {
    const items = [{ id: "plan", module: "running" as const }, { id: "gym", module: "strength" as const }, { id: "profile" }];
    expect(filterItemsByModules(items, ["running"]).map((i) => i.id)).toEqual(["plan", "profile"]);
    expect(filterItemsByModules(items, ["strength"]).map((i) => i.id)).toEqual(["gym", "profile"]);
    expect(filterItemsByModules(items, []).map((i) => i.id)).toEqual(["profile"]);
    expect(isModuleVisible(undefined, [])).toBe(true);
    expect(isModuleVisible("coach", ["running"])).toBe(false);
  });
});
