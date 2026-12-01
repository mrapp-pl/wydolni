import { describe, expect, it } from "vitest";
import { paceBandScenarios } from "./calculators";

const DISTANCES = [5, 10, 21.0975, 42.195];

describe("paceBandScenarios", () => {
  it.each(DISTANCES)("cel kończy się dokładnie w czasie celu (±1 s) na %s km", (km) => {
    const goal = Math.round(km * 330);
    const [g] = paceBandScenarios({ distanceKm: km, goalSeconds: goal });
    expect(g!.id).toBe("goal");
    expect(Math.abs(g!.finishSeconds - goal)).toBeLessThanOrEqual(1);
    expect(g!.points.at(-1)!.distanceKm).toBe(km);
  });

  it.each(DISTANCES)("punkty rosnące, bez „:60”, jest dokładnie jeden półmetek (%s km)", (km) => {
    for (const s of paceBandScenarios({ distanceKm: km, goalSeconds: Math.round(km * 301) })) {
      const d = s.points.map((p) => p.distanceKm);
      expect([...d].sort((a, b) => a - b)).toEqual(d);
      expect(new Set(d).size).toBe(d.length);
      expect(s.points.filter((p) => p.isHalf)).toHaveLength(1);
      for (const p of s.points) {
        expect(p.label).not.toMatch(/:60/);
        expect(Number.isInteger(p.elapsedSeconds)).toBe(true);
      }
      const e = s.points.map((p) => p.elapsedSeconds);
      expect([...e].sort((a, b) => a - b)).toEqual(e);
    }
  });

  it("ostrożny to +3%, zły dzień zwalnia o 7% od 25. km (maraton)", () => {
    const [g, c, b] = paceBandScenarios({ distanceKm: 42.195, goalSeconds: 3 * 3600 });
    expect(c!.finishSeconds).toBe(Math.round(3 * 3600 * 1.03));
    const at = (s: typeof g, km: number) => s!.points.find((p) => p.distanceKm === km)!.elapsedSeconds;
    expect(at(b, 25)).toBe(at(g, 25));
    expect(b!.finishSeconds).toBeGreaterThan(g!.finishSeconds);
    const pace = (3 * 3600) / 42.195;
    expect(b!.finishSeconds).toBe(Math.round(25 * pace + (42.195 - 25) * pace * 1.07));
  });

  it("na krótkim dystansie zły dzień zaczyna się od 60% trasy", () => {
    const [g, , b] = paceBandScenarios({ distanceKm: 10, goalSeconds: 3000 });
    expect(b!.points.find((p) => p.distanceKm === 5)!.elapsedSeconds).toBe(g!.points.find((p) => p.distanceKm === 5)!.elapsedSeconds);
    expect(b!.finishSeconds).toBe(Math.round(6 * 300 + 4 * 300 * 1.07));
  });

  it("półmetek 10 km pokrywa się z punktem 5 km (jeden punkt)", () => {
    const [g] = paceBandScenarios({ distanceKm: 10, goalSeconds: 3000 });
    expect(g!.points.map((p) => p.distanceKm)).toEqual([5, 10]);
    expect(g!.points[0]!.isHalf).toBe(true);
  });

  it("zły dystans lub czas → pusta lista", () => {
    for (const input of [
      { distanceKm: 0, goalSeconds: 100 },
      { distanceKm: 2, goalSeconds: 600 },
      { distanceKm: 101, goalSeconds: 600 },
      { distanceKm: 10, goalSeconds: 0 },
      { distanceKm: 10, goalSeconds: -5 },
      { distanceKm: Number.NaN, goalSeconds: 600 },
      { distanceKm: 10, goalSeconds: Number.POSITIVE_INFINITY },
    ]) expect(paceBandScenarios(input)).toEqual([]);
  });
});
