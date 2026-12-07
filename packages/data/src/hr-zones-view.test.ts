import { describe, expect, it } from "vitest";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { hrZonesView } from "./hr-zones-view";
import type { ZonesRow } from "./profile";

const row = (extra: Partial<Record<string, unknown>> = {}) =>
  ({ id: "z1", valid_from: "2026-01-01", hr_max: 190, hr_rest: 50, lthr: null, lt1_hr: null, lt2_hr: null, lt1_pace_s_per_km: null, lt2_pace_s_per_km: null, pace_zones: null, ...extra }) as unknown as ZonesRow;

const withHr = (hr: number): ActivitySample[] => Array.from({ length: 11 }, (_, i) => ({ t: i * 10, hr }));
const withoutHr: ActivitySample[] = Array.from({ length: 11 }, (_, i) => ({ t: i * 10 }));

describe("hrZonesView", () => {
  it("shows no card without heart rate, for Strava rows, without samples or while the profile loads", () => {
    expect(hrZonesView({ source: "fit", samples: withoutHr }, row())).toEqual({ kind: "none" });
    expect(hrZonesView({ source: "fit", samples: undefined }, row())).toEqual({ kind: "none" });
    expect(hrZonesView({ source: "strava", samples: withHr(150) }, row())).toEqual({ kind: "none" });
    expect(hrZonesView({ source: "fit", samples: withHr(150) }, undefined)).toEqual({ kind: "none" });
  });

  it("asks for zones when the profile has none", () => {
    expect(hrZonesView({ source: "fit", samples: withHr(150) }, null)).toEqual({ kind: "noZones" });
    expect(hrZonesView({ source: "fit", samples: withHr(150) }, row({ hr_max: null }))).toEqual({ kind: "noZones" });
  });

  it("returns four bands with time that adds up when zones exist", () => {
    const view = hrZonesView({ source: "fit", samples: withHr(150) }, row());
    expect(view.kind).toBe("bands");
    if (view.kind !== "bands") return;
    expect(view.bands.map((b) => b.code)).toEqual(["easy", "steady", "threshold", "hard"]);
    expect(view.time.zones).toHaveLength(4);
    expect(view.time.zones.reduce((sum, z) => sum + z.seconds, 0)).toBeCloseTo(view.time.totalS - view.time.outsideS, 5);
    expect(view.time.totalS).toBeGreaterThan(0);
  });
});
