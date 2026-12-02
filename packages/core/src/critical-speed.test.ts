import { describe, expect, it } from "vitest";
import { criticalSpeed } from "./critical-speed";

describe("criticalSpeed", () => {
  it("3 km in 12:30 and 5 km in 21:40 give CS 3.64 m/s (4:35/km) and D' 273 m", () => {
    const r = criticalSpeed({ km: 3, seconds: 750 }, { km: 5, seconds: 1300 })!;
    expect(r.speedMps).toBeCloseTo(2000 / 550, 9);
    expect(r.paceSPerKm).toBeCloseTo(275, 6);
    expect(r.reserveM).toBe(273);
  });

  it("does not depend on the order of the two efforts", () => {
    const a = { km: 3, seconds: 750 };
    const b = { km: 5, seconds: 1300 };
    expect(criticalSpeed(b, a)).toEqual(criticalSpeed(a, b));
  });

  it("rejects durations outside 2-30 minutes", () => {
    expect(criticalSpeed({ km: 0.4, seconds: 90 }, { km: 3, seconds: 750 })).toBeNull();
    expect(criticalSpeed({ km: 3, seconds: 750 }, { km: 10, seconds: 2400 })).toBeNull();
  });

  it("rejects efforts too close in duration", () => {
    expect(criticalSpeed({ km: 3, seconds: 750 }, { km: 3.2, seconds: 800 })).toBeNull();
  });

  it("rejects a longer effort that covers no more distance, and a negative reserve", () => {
    expect(criticalSpeed({ km: 5, seconds: 600 }, { km: 4, seconds: 1300 })).toBeNull();
    // faster average on the longer effort than a constant speed allows: CS above short-effort speed
    expect(criticalSpeed({ km: 1, seconds: 300 }, { km: 5, seconds: 1200 })).toBeNull();
  });

  it("rejects non-finite and non-positive input", () => {
    expect(criticalSpeed({ km: NaN, seconds: 750 }, { km: 5, seconds: 1300 })).toBeNull();
    expect(criticalSpeed({ km: 0, seconds: 750 }, { km: 5, seconds: 1300 })).toBeNull();
    expect(criticalSpeed({ km: 3, seconds: Infinity }, { km: 5, seconds: 1300 })).toBeNull();
  });
});
