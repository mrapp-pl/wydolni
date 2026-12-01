import { describe, expect, it } from "vitest";
import { midRaceAdjust } from "./predict";

const base = { distanceKm: 21.0975, goalS: 6300 };

describe("midRaceAdjust", () => {
  it("jest na planie, gdy tempo równe", () => {
    const r = midRaceAdjust({ ...base, atKm: 10, elapsedS: 2986 });
    expect(r).not.toBeNull();
    expect(Math.abs(r!.deltaS)).toBeLessThanOrEqual(1);
    expect(r!.chaseRisk).toBe(false);
    expect(r!.holdPaceFinishS).toBeGreaterThanOrEqual(6299);
    expect(r!.holdPaceFinishS).toBeLessThanOrEqual(6301);
  });
  it("za planem: dodatnia różnica, tempo do mety szybsze, ryzyko gonienia", () => {
    const r = midRaceAdjust({ ...base, atKm: 10, elapsedS: 3200 })!;
    expect(r.deltaS).toBeGreaterThan(200);
    expect(r.requiredPaceSPerKm!).toBeLessThan(r.currentPaceSPerKm!);
    expect(r.chaseRisk).toBe(true);
    expect(r.fatigueFinishS).toBeGreaterThanOrEqual(r.holdPaceFinishS);
    expect(r.goalFinishS).toBe(6300);
  });
  it("przed planem: ujemna różnica", () => {
    expect(midRaceAdjust({ ...base, atKm: 10, elapsedS: 2800 })!.deltaS).toBeLessThan(0);
  });
  it("km=0: cel jako scenariusz, brak tempa bieżącego", () => {
    const r = midRaceAdjust({ ...base, atKm: 0, elapsedS: 0 })!;
    expect(r.currentPaceSPerKm).toBeNull();
    expect(r.deltaS).toBe(0);
    expect(r.holdPaceFinishS).toBe(6300);
    expect(r.chaseRisk).toBe(false);
  });
  it("km=meta: nic do nadrobienia", () => {
    const r = midRaceAdjust({ ...base, atKm: base.distanceKm, elapsedS: 6200 })!;
    expect(r.remainingKm).toBe(0);
    expect(r.requiredPaceSPerKm).toBeNull();
    expect(r.goalMissed).toBe(false);
    expect(r.holdPaceFinishS).toBe(6200);
    expect(r.deltaS).toBe(-100);
  });
  it("już za celem przed metą", () => {
    const r = midRaceAdjust({ ...base, atKm: 20, elapsedS: 6400 })!;
    expect(r.goalMissed).toBe(true);
    expect(r.requiredPaceSPerKm).toBeNull();
    expect(r.chaseRisk).toBe(false);
  });
  it("niepoprawne wejście → null", () => {
    expect(midRaceAdjust({ ...base, atKm: -1, elapsedS: 10 })).toBeNull();
    expect(midRaceAdjust({ ...base, atKm: 30, elapsedS: 10 })).toBeNull();
    expect(midRaceAdjust({ ...base, atKm: 5, elapsedS: 0 })).toBeNull();
    expect(midRaceAdjust({ ...base, atKm: 0, elapsedS: 5 })).toBeNull();
    expect(midRaceAdjust({ distanceKm: 0, goalS: 100, atKm: 0, elapsedS: 0 })).toBeNull();
    expect(midRaceAdjust({ ...base, atKm: Number.NaN, elapsedS: 10 })).toBeNull();
  });
});
