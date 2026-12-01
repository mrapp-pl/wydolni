import { describe, expect, it } from "vitest";
import { consentAllows, consentScopedDays, CONSENT_COLLECTIONS, missingConsents, requiredConsent } from "./consent-scope";
import { CONSENTS } from "./legal-documents";

describe("requiredConsent", () => {
  it("regeneracja wymaga zgody zdrowotnej, żywienie — żywieniowej", () => {
    expect(requiredConsent("wellness_days")).toBe("health_data");
    for (const name of ["meals", "foods", "recipes", "nutrition_settings", "nutrition_days", "food_favorites", "meal_templates", "water_days"]) {
      expect(requiredConsent(name)).toBe("nutrition_data");
    }
  });

  it("dane treningowe i nawyki bez zgody art. 9", () => {
    for (const name of ["activities", "plan_days", "races", "shoes", "habits", "habit_logs", "profiles"]) {
      expect(requiredConsent(name)).toBeNull();
    }
  });

  it("cele: waga, kroki i sen zdrowotne; km/tydz. i czas na start nie", () => {
    expect(requiredConsent("goals", { kind: "weight" })).toBe("health_data");
    expect(requiredConsent("goals", { kind: "steps" })).toBe("health_data");
    expect(requiredConsent("goals", { kind: "sleep" })).toBe("health_data");
    expect(requiredConsent("goals", { kind: "weekly_km" })).toBeNull();
    expect(requiredConsent("goals", { kind: "race_time" })).toBeNull();
  });

  it("cel bez rozpoznanego rodzaju — fail-closed (zdrowotny)", () => {
    expect(requiredConsent("goals")).toBe("health_data");
    expect(requiredConsent("goals", { kind: 3 })).toBe("health_data");
  });

  it("zakresy kolekcji są rozłączne i dotyczą tylko zgód art. 9", () => {
    const article9 = CONSENTS.filter((c) => c.article9).map((c) => c.purpose);
    expect(Object.keys(CONSENT_COLLECTIONS).sort()).toEqual([...article9].sort());
    const all = Object.values(CONSENT_COLLECTIONS).flat();
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("consentAllows", () => {
  it("bez zgód blokuje dane zdrowotne i żywieniowe, przepuszcza resztę", () => {
    expect(consentAllows({}, "wellness_days")).toBe(false);
    expect(consentAllows({}, "meals")).toBe(false);
    expect(consentAllows({ health_data: false }, "goals", { kind: "weight" })).toBe(false);
    expect(consentAllows({}, "goals", { kind: "weekly_km" })).toBe(true);
    expect(consentAllows({}, "activities")).toBe(true);
  });

  it("zgoda otwiera tylko swój zakres", () => {
    const health = { health_data: true };
    expect(consentAllows(health, "wellness_days")).toBe(true);
    expect(consentAllows(health, "goals", { kind: "sleep" })).toBe(true);
    expect(consentAllows(health, "meals")).toBe(false);
    expect(consentAllows({ nutrition_data: true }, "water_days")).toBe(true);
    expect(consentAllows({ nutrition_data: true }, "wellness_days")).toBe(false);
  });
});

describe("missingConsents", () => {
  it("zwraca brakujące w stałej kolejności", () => {
    expect(missingConsents({}, ["nutrition_data", "health_data"])).toEqual(["health_data", "nutrition_data"]);
    expect(missingConsents({ health_data: true }, ["health_data", "nutrition_data"])).toEqual(["nutrition_data"]);
    expect(missingConsents({ health_data: true, nutrition_data: true }, ["health_data", "nutrition_data"])).toEqual([]);
    expect(missingConsents({}, [])).toEqual([]);
  });
});

describe("consentScopedDays", () => {
  const days = [
    { day: "2026-11-01", weightKg: 70, steps: 8000, intakeKcal: 2100, mood: 4 },
    { day: "2026-11-02", intakeKcal: 1900 },
    { day: "2026-11-03", sleepHours: 7.5, rhr: 48, hrv: 70, energy: 3 },
  ];

  it("obie zgody — bez zmian (kopia)", () => {
    const out = consentScopedDays(days, { health_data: true, nutrition_data: true });
    expect(out).toEqual(days);
    expect(out).not.toBe(days);
  });

  it("bez zgody zdrowotnej znikają waga, kroki, sen, RHR, HRV i samopoczucie", () => {
    expect(consentScopedDays(days, { nutrition_data: true })).toEqual([
      { day: "2026-11-01", intakeKcal: 2100 },
      { day: "2026-11-02", intakeKcal: 1900 },
    ]);
  });

  it("bez zgody żywieniowej znikają kcal", () => {
    expect(consentScopedDays(days, { health_data: true })).toEqual([
      { day: "2026-11-01", weightKg: 70, steps: 8000, mood: 4 },
      { day: "2026-11-03", sleepHours: 7.5, rhr: 48, hrv: 70, energy: 3 },
    ]);
  });

  it("bez zgód — nic", () => {
    expect(consentScopedDays(days, {})).toEqual([]);
  });

  it("nie zmienia wejścia", () => {
    const copy = structuredClone(days);
    consentScopedDays(days, {});
    expect(days).toEqual(copy);
  });
});
