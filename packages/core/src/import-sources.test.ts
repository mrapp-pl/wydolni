import { describe, expect, it } from "vitest";
import { importCounts, importFreshness, summarizeImportSources } from "./import-sources";

describe("importCounts", () => {
  it("lists only what the source brought, in a stable order", () => {
    expect(importCounts({ workouts: 20, sleepNights: 0, restingHr: 0, hrv: 0, weight: 0 })).toEqual([{ id: "workouts", count: 20 }]);
    expect(importCounts({ workouts: 0, sleepNights: 3, restingHr: 2, hrv: 0, weight: 1 }).map((c) => c.id)).toEqual(["sleepNights", "restingHr", "weight"]);
    expect(importCounts({ workouts: 0, sleepNights: 0, restingHr: 0, hrv: 0, weight: 0 })).toEqual([]);
  });
});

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

describe("importFreshness", () => {
  const sum = (lastImportAt: string) => [{ source: "garmin" as const, lastImportAt, workouts: 0, sleepNights: 1, restingHr: 0, hrv: 0, weight: 0 }];
  const now = "2026-12-20T10:00:00Z";
  it("is fresh at 13 and 14 days, stale from 15", () => {
    expect(importFreshness(sum("2026-12-07T10:00:00Z"), now)[0]).toMatchObject({ status: "fresh", daysAgo: 13 });
    expect(importFreshness(sum("2026-12-06T10:00:00Z"), now)[0]).toMatchObject({ status: "fresh", daysAgo: 14 });
    expect(importFreshness(sum("2026-12-05T10:00:00Z"), now)[0]).toMatchObject({ status: "stale", daysAgo: 15 });
  });
  it("treats a future timestamp as fresh with 0 days", () => {
    expect(importFreshness(sum("2027-01-05T10:00:00Z"), now)[0]).toMatchObject({ status: "fresh", daysAgo: 0 });
  });
  it("counts Europe/Warsaw calendar days around midnight", () => {
    // 23:30 UTC on 12-05 is already 12-06 in Warsaw (UTC+1): 14 days before 12-20.
    expect(importFreshness(sum("2026-12-05T23:30:00Z"), now)[0]?.daysAgo).toBe(14);
    expect(importFreshness(sum("2026-12-05T22:30:00Z"), now)[0]?.daysAgo).toBe(15);
  });
  it("handles an unparsable timestamp as never and an empty list", () => {
    expect(importFreshness(sum("nope"), now)[0]).toEqual({ source: "garmin", status: "never", daysAgo: null });
    expect(importFreshness([], now)).toEqual([]);
  });
});

describe("Polar imports get their own line (#2150 review)", () => {
  it("activities with external_id polar:… count as Polar, not Apple Health / Health Connect", () => {
    const rows = summarizeImportSources(
      [{ source: "health", created_at: "2026-12-10T10:00:00Z", sleep_minutes: 420 }],
      [
        { source: "health", created_at: "2026-12-12T10:00:00Z", external_id: "polar:2026-12-01T06:00:00.000Z" },
        { source: "health", created_at: "2026-12-12T10:00:00Z", external_id: "polar:2026-12-02T17:00:00.000Z" },
        { source: "fit", created_at: "2026-12-11T10:00:00Z", external_id: null },
      ],
    );
    expect(rows.map((r) => [r.source, r.workouts, r.sleepNights])).toEqual([["health", 0, 1], ["polar", 2, 0], ["fit", 1, 0]]);
    expect(importFreshness(rows, "2026-12-30T10:00:00Z").find((f) => f.source === "polar")?.status).toBe("stale");
  });
});
