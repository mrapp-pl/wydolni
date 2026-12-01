import { describe, expect, it } from "vitest";
import { flatEquivalentPace, slopePace, SLOPE_GRADE_RANGE } from "./treadmill";

// Przegląd #1052: flatEquivalentPace — granice zakresów i szczegóły zaokrągleń.
describe("flatEquivalentPace (przegląd #1052)", () => {
  it("krańce nachylenia −30 i 30 są dozwolone", () => {
    expect(flatEquivalentPace(600, SLOPE_GRADE_RANGE.max)).not.toBeNull();
    expect(flatEquivalentPace(300, SLOPE_GRADE_RANGE.min)).not.toBeNull();
  });
  it("krańce tempa wejściowego i wyniku (0%: wynik = wejście)", () => {
    expect(flatEquivalentPace(120, 0)?.flatPaceSecPerKm).toBe(120);
    expect(flatEquivalentPace(119.9, 0)).toBeNull();
    expect(flatEquivalentPace(900, 0)?.flatPaceSecPerKm).toBe(900);
    expect(flatEquivalentPace(901, 0)).toBeNull();
    expect(flatEquivalentPace(2400.1, 20)).toBeNull();
  });
  it("−Infinity i NaN → null", () => {
    expect(flatEquivalentPace(300, Number.NEGATIVE_INFINITY)).toBeNull();
    expect(flatEquivalentPace(300, Number.NaN)).toBeNull();
    expect(flatEquivalentPace(Number.POSITIVE_INFINITY, 0)).toBeNull();
  });
  it("pola wyniku: pełne sekundy, nachylenie i etykieta spójne", () => {
    const f = flatEquivalentPace(480.4, 10)!;
    expect(f.gradePercent).toBe(10);
    expect(f.slopePaceSecPerKm).toBe(480);
    expect(Number.isInteger(f.flatPaceSecPerKm)).toBe(true);
    expect(f.flatLabel).toMatch(/^\d{1,2}:\d{2}$/);
  });
  it("jest monotoniczne: wolniejsze tempo na stoku → wolniejsze tempo po płaskim", () => {
    let prev = 0;
    for (let s = 200; s <= 800; s += 20) {
      const f = flatEquivalentPace(s, 8)!.flatPaceSecPerKm;
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
  });
  it("odwrotność slopePace na siatce temp i nachyleń (±2 s)", () => {
    for (const g of [-20, -10, -5, 0, 5, 12, 25]) {
      for (const flat of [180, 240, 300, 420, 600]) {
        const s = slopePace(flat, g);
        if (!s) continue;
        const back = flatEquivalentPace(s.paceSecPerKm, g);
        if (back) expect(Math.abs(back.flatPaceSecPerKm - flat)).toBeLessThanOrEqual(2);
      }
    }
  });
});
