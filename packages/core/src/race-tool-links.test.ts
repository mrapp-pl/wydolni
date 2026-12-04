import { describe, expect, it } from "vitest";
import { PACE_TABLE_DISTANCES, paceTableBySlug } from "./pace-table";
import { CUTOFF_CALC_SLUG, raceToolLinks, raceToolLinksFor } from "./race-tool-links";
import { raceTargetBySlug } from "./race-targets";

describe("raceToolLinks", () => {
  it("maps standard distances to a pace table and a goal page", () => {
    const hm = raceToolLinks(21.0975);
    expect(hm?.paceTableSlug).toBe("polmaraton");
    expect(raceTargetBySlug(hm?.goalSlug ?? "")?.distance).toBe("hm");
    const ten = raceToolLinks(10);
    expect(ten?.paceTableSlug).toBe("10-km");
    expect(raceTargetBySlug(ten?.goalSlug ?? "")?.distance).toBe("10k");
    expect(ten?.cutoffSlug).toBe(CUTOFF_CALC_SLUG);
  });

  it("tolerates rounded half-marathon and marathon distances", () => {
    expect(raceToolLinks(21.1)?.paceTableSlug).toBe("polmaraton");
    expect(raceToolLinks(42.2)?.paceTableSlug).toBe("maraton");
  });

  it("every returned slug is an existing route (guard)", () => {
    for (const def of PACE_TABLE_DISTANCES) {
      const links = raceToolLinks(def.distanceKm);
      expect(links, def.slug).not.toBeNull();
      if (links?.paceTableSlug) expect(paceTableBySlug(links.paceTableSlug)).toBeDefined();
      if (links?.goalSlug) expect(raceTargetBySlug(links.goalSlug)).toBeDefined();
    }
  });

  it("returns null for unknown or invalid distances (no thin block)", () => {
    expect(raceToolLinks(7.5)).toBeNull();
    expect(raceToolLinks(0)).toBeNull();
    expect(raceToolLinks(-5)).toBeNull();
    expect(raceToolLinks(Number.NaN)).toBeNull();
    expect(raceToolLinks(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("raceToolLinksFor skips unknown distances and duplicates, keeps order", () => {
    expect(raceToolLinksFor([7.5])).toEqual([]);
    expect(raceToolLinksFor([])).toEqual([]);
    expect(raceToolLinksFor([10, 7.5, 21.0975, 21.1, 5]).map((l) => l.paceTableSlug)).toEqual(["10-km", "polmaraton", "5-km"]);
  });
});
