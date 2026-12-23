import { describe, expect, it } from "vitest";
import { wellnessSummary } from "./WellnessCard";

describe("closed weight-and-recovery row", () => {
  it("shows what is logged, with the Polish decimal comma", () => {
    expect(wellnessSummary({ weight_kg: 66.4, sleep_minutes: 450 }, 0)).toBe("66,4 kg · sen 7,5 h");
  });
  it("says there is no entry instead of a zero", () => {
    expect(wellnessSummary(undefined, 0)).toBe("Brak wpisu");
    expect(wellnessSummary({ weight_kg: null, sleep_minutes: null }, 0)).toBe("Brak wpisu");
  });
  it("keeps recovery signals visible while the card is closed", () => {
    expect(wellnessSummary({ weight_kg: 66.4, sleep_minutes: null }, 2)).toBe("66,4 kg · sygnały: 2");
  });
});
