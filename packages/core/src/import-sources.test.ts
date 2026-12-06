import { describe, expect, it } from "vitest";
import { summarizeImportSources } from "./import-sources";

describe("summarizeImportSources", () => {
  it("returns nothing for no data and ignores manual/strava rows", () => {
    expect(summarizeImportSources([], [])).toEqual([]);
    expect(summarizeImportSources([{ source: "manual", created_at: "2026-12-01T10:00:00Z", weight_kg: 70 }, { source: "strava", created_at: "2026-12-01T10:00:00Z", resting_hr: 50 }], [{ source: "strava", created_at: "2026-12-01T10:00:00Z" }])).toEqual([]);
  });
  it("counts a single source and takes the latest created_at", () => {
    const r = summarizeImportSources(
      [
        { source: "garmin", created_at: "2026-12-01T10:00:00Z", sleep_minutes: 420, resting_hr: 50 },
        { source: "garmin", created_at: "2026-12-03T10:00:00Z", sleep_minutes: 400, hrv_ms: 60, weight_kg: null },
      ],
      [],
    );
    expect(r).toEqual([{ source: "garmin", lastImportAt: "2026-12-03T10:00:00Z", workouts: 0, sleepNights: 2, restingHr: 1, hrv: 1, weight: 0 }]);
  });
  it("keeps mixed sources apart in a stable order", () => {
    const r = summarizeImportSources(
      [{ source: "health", created_at: "2026-12-02T08:00:00Z", weight_kg: 71.2 }, { source: "garmin", created_at: "2026-12-01T08:00:00Z", resting_hr: 49 }],
      [{ source: "fit", created_at: "2026-12-04T08:00:00Z" }, { source: "fit", created_at: "2026-12-05T08:00:00Z" }, { source: "gpx", created_at: "2026-12-01T08:00:00Z" }],
    );
    expect(r.map((x) => x.source)).toEqual(["garmin", "health", "fit", "gpx"]);
    expect(r.find((x) => x.source === "fit")).toMatchObject({ workouts: 2, lastImportAt: "2026-12-05T08:00:00Z" });
    expect(r.find((x) => x.source === "health")).toMatchObject({ weight: 1, workouts: 0 });
  });
});
