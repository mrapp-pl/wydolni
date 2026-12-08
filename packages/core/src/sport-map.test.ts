import { describe, expect, it } from "vitest";
import { garminActivityType } from "./activity-garmin";
import { fitSport } from "./activity-fit";
import { tcxSport } from "./activity-tcx";
import { mapHealthSport } from "./health-import";
import { SHARED_SPORT_KEYS, sportFromKey } from "./sport-map";

describe("shared sport map", () => {
  it("health and Garmin mappers agree on every shared key", () => {
    for (const key of SHARED_SPORT_KEYS) {
      expect(mapHealthSport(key), key).toBe(garminActivityType(key));
      expect(sportFromKey(key), key).not.toBeUndefined();
    }
  });

  it("normalises case, spaces, dashes and camelCase", () => {
    expect(mapHealthSport("Functional Strength-Training")).toBe("strength");
    expect(garminActivityType("INDOOR_WALKING")).toBe("walk");
    expect(sportFromKey("FunctionalStrengthTraining")).toBe("strength");
  });

  it("unknown or non-string keys stay 'other'", () => {
    expect(sportFromKey("yoga")).toBe("other");
    expect(sportFromKey("__proto__")).toBe("other");
    expect(garminActivityType(undefined)).toBe("other");
    expect(mapHealthSport("")).toBe("other");
  });

  it("TCX and FIT use the same table for simple sports", () => {
    expect(tcxSport("Biking")).toBe("ride");
    expect(tcxSport(undefined)).toBe("run");
    expect(tcxSport("Other")).toBe("other");
    expect(fitSport("eBiking", "")).toBe("ride");
    expect(fitSport("walking", undefined)).toBe("walk");
    expect(fitSport("training", "strengthTraining")).toBe("strength");
    expect(fitSport("training", "yoga")).toBe("other");
    expect(fitSport("running", "trail")).toBe("trail_run");
    expect(fitSport("rowing", "")).toBe("other");
  });
});
