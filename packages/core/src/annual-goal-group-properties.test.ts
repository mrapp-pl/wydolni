import { describe, expect, it } from "vitest";
import { annualGoal } from "./annual-goal";
import { groupPaces, staggerStarts, MAX_GROUPS, MAX_REPS } from "./group-session";
import { t10kFromResult } from "./paces";

describe("annualGoal: przypadki brzegowe i własności", () => {
  const base = { goalKm: 1000, year: 2026, today: "2026-06-15" };

  it("rok zwykły 365 dni, przestępny 366; kmPerDay = cel / dni", () => {
    expect(annualGoal({ ...base, year: 2026 })!.totalDays).toBe(365);
    expect(annualGoal({ ...base, year: 2028, today: "2028-06-15" })!.totalDays).toBe(366);
    expect(annualGoal({ ...base, year: 1900, today: "1900-06-15" })!.totalDays).toBe(365); // 1900 nie jest przestępny
    expect(annualGoal({ ...base, year: 2000, today: "2000-06-15" })!.totalDays).toBe(366);
    expect(annualGoal({ goalKm: 365, year: 2026, today: "2026-01-01" })!.kmPerDay).toBe(1);
  });
  it("niepoprawne dane → null (zero, ujemne, NaN, Infinity, rok i data poza zakresem)", () => {
    for (const goalKm of [0, -1, NaN, Infinity]) expect(annualGoal({ ...base, goalKm })).toBeNull();
    for (const year of [1899, 2201, 2026.5, NaN]) expect(annualGoal({ ...base, year })).toBeNull();
    expect(annualGoal({ ...base, doneKm: -1 })).toBeNull();
    expect(annualGoal({ ...base, doneKm: NaN })).toBeNull();
    expect(annualGoal({ ...base, runsPerWeek: 0 })).toBeNull();
    expect(annualGoal({ ...base, runsPerWeek: 15 })).toBeNull();
    expect(annualGoal({ ...base, today: "2026-02-30" })).toBeNull();
    expect(annualGoal({ ...base, today: "nie-data" })).toBeNull();
    expect(annualGoal({ ...base, startDay: "2025-12-31" })).toBeNull();
    expect(annualGoal({ ...base, startDay: "2027-01-01" })).toBeNull();
  });
  it("dziś przed startem → notStarted; po końcu roku → remainingDays 0 i brak tempa wymaganego", () => {
    const before = annualGoal({ ...base, today: "2025-12-31" })!;
    expect(before.status).toBe("notStarted");
    expect(before.plannedKmToday).toBe(0);
    expect(before.remainingDays).toBe(365);
    const after = annualGoal({ ...base, today: "2027-03-01", doneKm: 400 })!;
    expect(after.remainingDays).toBe(0);
    expect(after.requiredKmPerWeek).toBeNull();
    expect(after.plannedKmToday).toBe(1000);
    expect(after.status).toBe("behind");
  });
  it("cel osiągnięty = done, przekroczony = over, także gdy rok jeszcze się nie zaczął", () => {
    expect(annualGoal({ ...base, doneKm: 1000 })!.status).toBe("done");
    expect(annualGoal({ ...base, doneKm: 1000.1 })!.status).toBe("over");
    expect(annualGoal({ ...base, today: "2025-12-01", doneKm: 1000 })!.status).toBe("done");
  });
  it("więcej przebiegnięte ⇒ odchylenie niemalejące; status przechodzi behind → onTrack → ahead", () => {
    const order = { behind: 0, onTrack: 1, ahead: 2, done: 3, over: 4, notStarted: -1 } as const;
    let prevDelta = -Infinity;
    let prevRank = -1;
    for (let done = 0; done <= 1100; done += 10) {
      const r = annualGoal({ ...base, doneKm: done })!;
      expect(r.deltaKm).toBeGreaterThanOrEqual(prevDelta);
      expect(order[r.status]).toBeGreaterThanOrEqual(prevRank);
      prevDelta = r.deltaKm;
      prevRank = order[r.status];
    }
  });
  it("kamienie milowe: rosnące km i dni, ostatni na 31 grudnia, w roku celu", () => {
    for (const startDay of [undefined, "2026-03-01", "2026-12-31"]) {
      const r = annualGoal({ ...base, startDay })!;
      expect(r.milestones.map((m) => m.fraction)).toEqual([0.25, 0.5, 0.75, 1]);
      for (let i = 1; i < 4; i++) {
        expect(r.milestones[i]!.km).toBeGreaterThanOrEqual(r.milestones[i - 1]!.km);
        expect(r.milestones[i]!.day >= r.milestones[i - 1]!.day).toBe(true);
      }
      expect(r.milestones[3]!.day).toBe("2026-12-31");
      expect(r.milestones[3]!.km).toBe(1000);
    }
  });
  it("start 31 grudnia: jeden dzień, bez dzielenia przez zero", () => {
    const r = annualGoal({ ...base, startDay: "2026-12-31", today: "2026-12-31" })!;
    expect(r.totalDays).toBe(1);
    expect(Number.isFinite(r.kmPerWeek)).toBe(true);
    expect(r.remainingDays).toBe(0);
  });
  it("próg „extreme” > 30 km/dzień", () => {
    expect(annualGoal({ goalKm: 30 * 365, year: 2026, today: "2026-01-01" })!.extreme).toBe(false);
    expect(annualGoal({ goalKm: 30 * 365 + 10, year: 2026, today: "2026-01-01" })!.extreme).toBe(true);
  });
  it("kmPerRun maleje wraz z liczbą biegów w tygodniu", () => {
    let prev = Infinity;
    for (let n = 1; n <= 14; n++) {
      const r = annualGoal({ ...base, runsPerWeek: n })!;
      expect(r.kmPerRun).toBeLessThanOrEqual(prev);
      prev = r.kmPerRun;
    }
  });
});

describe("trening grupowy: własności", () => {
  const workout = { reps: 6, distanceM: 800, zone: "I" as const, restS: 90 };
  const mk = (...secs: number[]) => secs.map((timeSeconds) => ({ result: { kind: "10k" as const, timeSeconds } }));

  it("szybsza grupa ⇒ szybsze tempo i krótszy odcinek; etykiety A…E po kolei", () => {
    const plans = groupPaces(workout, mk(2400, 2700, 3000, 3300, 3600))!;
    expect(plans.map((p) => p.label)).toEqual(["A", "B", "C", "D", "E"]);
    for (let i = 1; i < plans.length; i++) {
      expect(plans[i]!.paceSPerKm).toBeGreaterThan(plans[i - 1]!.paceSPerKm);
      expect(plans[i]!.repSeconds).toBeGreaterThan(plans[i - 1]!.repSeconds);
    }
  });
  it("workSeconds = repSeconds × reps; repSeconds = tempo × dystans", () => {
    const [p] = groupPaces(workout, mk(2700))!;
    expect(p!.workSeconds).toBeCloseTo(p!.repSeconds * 6, 8);
    expect(p!.repSeconds).toBeCloseTo(p!.paceSPerKm * 0.8, 8);
  });
  it("limity: 0 i 6 grup, 0 i 31 powtórzeń, ułamek powtórzeń, dystans ≤ 0, przerwa < 0 → null", () => {
    expect(groupPaces(workout, [])).toBeNull();
    expect(groupPaces(workout, mk(...Array(MAX_GROUPS + 1).fill(2700)))).toBeNull();
    expect(groupPaces({ ...workout, reps: 0 }, mk(2700))).toBeNull();
    expect(groupPaces({ ...workout, reps: MAX_REPS + 1 }, mk(2700))).toBeNull();
    expect(groupPaces({ ...workout, reps: 2.5 }, mk(2700))).toBeNull();
    expect(groupPaces({ ...workout, distanceM: 0 }, mk(2700))).toBeNull();
    expect(groupPaces({ ...workout, distanceM: NaN }, mk(2700))).toBeNull();
    expect(groupPaces({ ...workout, restS: -1 }, mk(2700))).toBeNull();
    expect(groupPaces({ ...workout, reps: MAX_REPS }, mk(...Array(MAX_GROUPS).fill(2700)))).not.toBeNull();
  });
  it("niepoprawny wynik grupy (0, ujemny, NaN) → null całego planu, bez wyjątku", () => {
    for (const bad of [0, -100, NaN]) expect(groupPaces(workout, mk(2700, bad))).toBeNull();
  });
  it("staggerStarts: najwolniejsza grupa 0, reszta ≥ 0, wszystkie kończą odcinek razem (±1 s)", () => {
    const plans = groupPaces(workout, mk(2400, 3000, 2700))!;
    const delays = staggerStarts(plans);
    expect(Math.min(...delays)).toBe(0);
    expect(delays[1]).toBe(0);
    expect(delays.every((d) => Number.isInteger(d) && d >= 0)).toBe(true);
    const ends = plans.map((p, i) => p.repSeconds + delays[i]!);
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThanOrEqual(0.5 + 1e-9);
  });
  it("jedna grupa: opóźnienie 0", () => {
    expect(staggerStarts(groupPaces(workout, mk(2700))!)).toEqual([0]);
  });
  it("tempo środkowe leży w przedziale strefy, a T10K z 10K 50:00 to 5:00/km", () => {
    expect(t10kFromResult({ kind: "10k", timeSeconds: 3000 })).toBeCloseTo(300, 8);
    const [p] = groupPaces(workout, mk(3000))!;
    expect(p!.paceSPerKm).toBeGreaterThanOrEqual(Math.min(p!.range.fast, p!.range.slow));
    expect(p!.paceSPerKm).toBeLessThanOrEqual(Math.max(p!.range.fast, p!.range.slow));
  });
});
