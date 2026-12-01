import { describe, expect, it } from "vitest";
import { athleteZones, isAllowedBirthYear, isAllowedHeightCm, zoneSourceOf } from "./athlete";
import { formatPace } from "./time";

describe("athleteZones", () => {
  it("wynik 10K 40:00 → T10K 4:00 i tempa stref", () => {
    const z = athleteZones({ basis: { kind: "10k", timeSeconds: 2400 }, hrmax: 200 });
    expect(z.t10k).toBe(240);
    expect(formatPace(z.paces!.E.fast)).toBe("5:12");
    expect(z.threshold?.source).toBe("formula");
    expect(z.hr?.source).toBe("hrmax");
    expect(z.fitnessIndex).toBeGreaterThan(50);
  });

  it("badanie ma pierwszeństwo (strefy HR i tempo progowe)", () => {
    const z = athleteZones({ basis: { kind: "10k", timeSeconds: 2400 }, hrmax: 200, lt1: 160, lt2: 182, lt2PaceSecPerKm: 250 });
    expect(z.hr?.source).toBe("lab");
    expect(z.threshold).toEqual({ pace: { fast: 250, slow: 250 }, source: "lab" });
  });

  it("bez wyniku: tylko strefy tętna", () => {
    const z = athleteZones({ lthr: 180 });
    expect(z.t10k).toBeNull();
    expect(z.paces).toBeNull();
    expect(z.hr?.source).toBe("lthr");
    expect(athleteZones({}).hr).toBeNull();
    expect(athleteZones({ t10k: 230 }).paces?.T10K).toEqual({ fast: 230, slow: 230 });
  });

  it("źródło wersji stref", () => {
    expect(zoneSourceOf({ lt1: 150, lt2: 175 })).toBe("lab_test");
    expect(zoneSourceOf({ basis: { kind: "5k", timeSeconds: 1200 } })).toBe("race");
    expect(zoneSourceOf({ basis: { kind: "test30", distanceKm: 7 } })).toBe("field_test");
    expect(zoneSourceOf({ hrmax: 190 })).toBe("manual");
  });

  it("rok urodzenia: min. 16 lat", () => {
    expect(isAllowedBirthYear(2010, 2026)).toBe(true);
    expect(isAllowedBirthYear(2011, 2026)).toBe(false);
    expect(isAllowedBirthYear(1900, 2026)).toBe(false);
  });

  it("wzrost: 120–230 cm, liczba całkowita", () => {
    expect(isAllowedHeightCm(120)).toBe(true);
    expect(isAllowedHeightCm(230)).toBe(true);
    expect(isAllowedHeightCm(182)).toBe(true);
    expect(isAllowedHeightCm(119)).toBe(false);
    expect(isAllowedHeightCm(231)).toBe(false);
    expect(isAllowedHeightCm(175.5)).toBe(false);
    expect(isAllowedHeightCm(Number.NaN)).toBe(false);
  });
});
