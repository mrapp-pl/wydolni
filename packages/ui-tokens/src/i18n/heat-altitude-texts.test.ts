import { describe, expect, it } from "vitest";
import { t } from "./index";

// The mobile "heat", "altitudePace" and "wind" calculators (apps/mobile/src/components/calc/) read these keys.
const HEAT = ["name", "tempLabel", "tempHint", "tempError", "humidityLabel", "humidityHint", "humidityError", "result", "slowdown", "dewPoint", "empty"] as const;
const ALTITUDE = ["name", "altitudeLabel", "altitudeHint", "altitudeError", "result", "change", "extra", "extraUnit", "empty"] as const;
const WIND = ["name", "windLabel", "windHint", "windError", "directionLabel", "dirHead", "dirHeadSide", "dirSide", "dirTailSide", "dirTail", "result", "change", "headwind", "headwindFront", "headwindBack", "empty"] as const;

describe("heat calculator texts", () => {
  it.each(HEAT)("has a non-empty text for %s", (key) => {
    const text = t(`calc.calculators.heat.${key}`);
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toBe(`calc.calculators.heat.${key}`);
  });
});

describe("altitudePace calculator texts", () => {
  it.each(ALTITUDE)("has a non-empty text for %s", (key) => {
    const text = t(`calc.calculators.altitudePace.${key}`);
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toBe(`calc.calculators.altitudePace.${key}`);
  });
});

describe("wind calculator texts", () => {
  it.each(WIND)("has a non-empty text for %s", (key) => {
    const text = t(`calc.calculators.wind.${key}`);
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toBe(`calc.calculators.wind.${key}`);
  });
});
