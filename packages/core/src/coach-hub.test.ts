import { describe, expect, it } from "vitest";
import {
  canAddZones,
  canEditStrengthPlan,
  canEditRunningPlan,
  canWriteCoachNote,
  coachHubSections,
  coachSharedAreas,
  parseCoachPermissions,
  pickCoachHubSection,
} from "./coach-hub";

describe("parseCoachPermissions", () => {
  it("keeps known permissions once, in a fixed order", () => {
    expect(parseCoachPermissions(["plan_write", "activities", "plan_write", "nutrition_read"])).toEqual(["activities", "plan_write", "nutrition_read"]);
  });

  it("drops unknown values and non-arrays", () => {
    expect(parseCoachPermissions(["activities", "admin", 3, null])).toEqual(["activities"]);
    expect(parseCoachPermissions("activities")).toEqual([]);
    expect(parseCoachPermissions(null)).toEqual([]);
  });
});

describe("coachHubSections", () => {
  it("full scope opens every section in display order", () => {
    expect(
      coachHubSections(["activities", "plan_read", "plan_write", "zones_read", "races_read", "wellness_read", "strength_read", "strength_write", "nutrition_read"]),
    ).toEqual(["activities", "analysis", "plan", "races", "zones", "health", "nutrition", "strength"]);
  });

  it("a strength-only link shows only the strength section", () => {
    expect(coachHubSections(["strength_read"])).toEqual(["strength"]);
  });

  it("plan_write alone is enough for the plan; zones need zones_read; races need races_read", () => {
    expect(coachHubSections(["plan_write"])).toEqual(["plan"]);
    expect(coachHubSections(["zones_read"])).toEqual(["zones"]);
    expect(coachHubSections(["races_read"])).toEqual(["races"]);
    expect(coachHubSections(["zones_write"])).toEqual([]);
  });

  it("health and nutrition need their own permissions (health data never by default)", () => {
    expect(coachHubSections(["activities", "plan_read"])).not.toContain("health");
    expect(coachHubSections(["activities", "plan_read"])).not.toContain("nutrition");
    expect(coachHubSections(["wellness_read"])).toEqual(["health"]);
    expect(coachHubSections(["nutrition_read"])).toEqual(["nutrition"]);
  });

  it("no permissions = nothing to open", () => {
    expect(coachHubSections([])).toEqual([]);
  });
});

describe("coachSharedAreas", () => {
  it("lists the shared areas without the derived analysis", () => {
    expect(coachSharedAreas(["activities", "plan_read", "strength_read"])).toEqual(["activities", "plan", "strength"]);
    expect(coachSharedAreas(["races_read"])).toEqual(["races"]);
  });
});

describe("write permissions", () => {
  it("coach note needs plan_write; editing the running plan also plan_read; strength editing needs strength_write", () => {
    expect(canWriteCoachNote(["plan_read"])).toBe(false);
    expect(canWriteCoachNote(["plan_read", "plan_write"])).toBe(true);
    expect(canEditRunningPlan(["plan_read"])).toBe(false);
    expect(canEditRunningPlan(["plan_write"])).toBe(false);
    expect(canEditRunningPlan(["plan_read", "plan_write"])).toBe(true);
    expect(canEditStrengthPlan(["strength_read"])).toBe(false);
    expect(canEditStrengthPlan(["strength_write"])).toBe(true);
  });
});

describe("canAddZones", () => {
  it("needs both the view and the separate write permission", () => {
    expect(canAddZones(["zones_read"])).toBe(false);
    expect(canAddZones(["zones_write"])).toBe(false);
    expect(canAddZones(["zones_read", "zones_write"])).toBe(true);
  });
});

describe("pickCoachHubSection", () => {
  const visible = coachHubSections(["activities", "plan_read"]);
  it("opens the requested section when it is allowed", () => {
    expect(pickCoachHubSection("plan", visible)).toBe("plan");
  });

  it("falls back to the first allowed section for a missing or forbidden one", () => {
    expect(pickCoachHubSection("nutrition", visible)).toBe("activities");
    expect(pickCoachHubSection(null, visible)).toBe("activities");
    expect(pickCoachHubSection("plan", [])).toBeNull();
  });
});
