import { describe, expect, it } from "vitest";
import { yasso800, YASSO_800_RANGE } from "./yasso-800";

describe("yasso800", () => {
  it("800 m w 3:00 daje maraton 3:00:00 i tempo 3:45/km", () => {
    const r = yasso800(180)!;
    expect(r.marathonSeconds).toBe(3 * 3600);
    expect(r.repeatPaceSPerKm).toBe(225);
    expect(r.recoverySeconds).toBe(180);
  });
  it("3:20 → 3:20:00 (minuty i sekundy zamieniają się na godziny i minuty)", () => {
    expect(yasso800(200)!.marathonSeconds).toBe(3 * 3600 + 20 * 60);
  });
  it("granice zakresu są włączone, poza nimi null", () => {
    expect(yasso800(YASSO_800_RANGE.min)).not.toBeNull();
    expect(yasso800(YASSO_800_RANGE.max)).not.toBeNull();
    expect(yasso800(YASSO_800_RANGE.min - 1)).toBeNull();
    expect(yasso800(YASSO_800_RANGE.max + 1)).toBeNull();
  });
  it("odrzuca NaN, nieskończoność i ułamki", () => {
    expect(yasso800(Number.NaN)).toBeNull();
    expect(yasso800(Number.POSITIVE_INFINITY)).toBeNull();
    expect(yasso800(180.5)).toBeNull();
  });
});
