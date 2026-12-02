import { describe, expect, it } from "vitest";
import { t } from "./index";

// The mobile "treadmillSpeed" calculator (apps/mobile/src/components/calc/TreadmillSpeedCalc.tsx) reads these keys.
const KEYS = ["name", "description", "mode", "modeGoals", "modePace", "modeSteps", "resultSpeed", "note", "empty"] as const;

describe("treadmillSpeed calculator texts", () => {
  it.each(KEYS)("has a non-empty text for %s", (key) => {
    const text = t(`calc.calculators.treadmillSpeed.${key}`);
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toBe(`calc.calculators.treadmillSpeed.${key}`);
  });
});
