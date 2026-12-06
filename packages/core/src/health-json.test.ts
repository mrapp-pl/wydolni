import { describe, expect, it } from "vitest";
import { HEALTH_JSON_MAX_RECORDS, parseHealthJson } from "./health-json";
import { mapHealthRecords } from "./health-import";

const doc = (records: unknown[], source = "health_connect") => ({ source, records });

describe("parseHealthJson", () => {
  it("parses every kind and feeds mapHealthRecords", () => {
    const r = parseHealthJson(
      doc([
        { kind: "steps", id: "a", start: "2026-12-01T08:00:00Z", end: "2026-12-01T09:00:00Z", count: 1200 },
        { kind: "sleep", id: "b", start: "2026-11-30T22:00:00Z", end: "2026-12-01T06:00:00Z" },
        { kind: "resting_hr", id: "c", at: "2026-12-01T06:10:00Z", bpm: 52 },
        { kind: "hrv", id: "d", at: "2026-12-01T06:10:00Z", ms: 70 },
        { kind: "weight", id: "e", at: "2026-12-01T07:00:00Z", value: 176, unit: "lb" },
        { kind: "workout", id: "f", sport: "Running", start: "2026-12-01T10:00:00Z", end: "2026-12-01T10:30:00Z", distanceM: 5000, avgHr: 150 },
      ]),
    );
    expect(r.invalid).toEqual([]);
    expect(r.records).toHaveLength(6);
    const m = mapHealthRecords(r.records);
    expect(m.rejected).toEqual([]);
    expect(m.workouts[0]).toMatchObject({ sport: "run", durationS: 1800, distanceM: 5000 });
    expect(m.wellness[0]).toMatchObject({ day: "2026-12-01", steps: 1200, sleep_minutes: 480, resting_hr: 52, hrv_ms: 70, weight_kg: 79.8 });
  });

  it("accepts a bare array with a default source, and a per-item source", () => {
    const r = parseHealthJson(
      [
        { kind: "resting_hr", id: "1", at: "2026-12-01T06:00:00Z", bpm: 50 },
        { kind: "resting_hr", id: "2", at: "2026-12-02T06:00:00Z", bpm: 51, source: "apple_health" },
      ],
      "garmin_export",
    );
    expect(r.records.map((x) => x.source)).toEqual(["garmin_export", "apple_health"]);
  });

  it("drops malformed items with a reason and keeps the rest", () => {
    const r = parseHealthJson(
      doc([
        null,
        "x",
        { kind: "nope", id: "1" },
        { kind: "steps", id: "", start: "a", end: "b", count: 1 },
        { kind: "steps", id: "2", start: "2026-12-01T08:00:00Z", end: "2026-12-01T09:00:00Z", count: "1200" },
        { kind: "weight", id: "3", at: "2026-12-01T07:00:00Z", value: 80, unit: "stone" },
        { kind: "weight", id: "4", at: "2026-12-01T07:00:00Z", value: 80, unit: "kg", source: "strava" },
        { kind: "workout", id: "5", sport: "run", start: "2026-12-01T10:00:00Z", end: "2026-12-01T10:30:00Z", distanceM: Number.NaN },
        { kind: "hrv", id: "6", at: "2026-12-01T06:00:00Z", ms: 65 },
      ]),
    );
    expect(r.invalid).toEqual([
      { index: 0, reason: "not_object" },
      { index: 1, reason: "not_object" },
      { index: 2, reason: "bad_kind" },
      { index: 3, reason: "bad_id" },
      { index: 4, reason: "bad_field" },
      { index: 5, reason: "bad_unit" },
      { index: 6, reason: "bad_source" },
      { index: 7, reason: "bad_field" },
    ]);
    expect(r.records).toHaveLength(1);
  });

  it("refuses documents of the wrong shape", () => {
    expect(parseHealthJson("x").error).toBe("bad_document");
    expect(parseHealthJson({ records: "no" }).error).toBe("bad_document");
    expect(parseHealthJson(null).error).toBe("bad_document");
  });

  it("requires a source when none is given anywhere", () => {
    const r = parseHealthJson([{ kind: "hrv", id: "1", at: "2026-12-01T06:00:00Z", ms: 60 }]);
    expect(r.invalid).toEqual([{ index: 0, reason: "bad_source" }]);
  });

  it("leaves implausible values and duplicates to mapHealthRecords", () => {
    const r = parseHealthJson(
      doc([
        { kind: "resting_hr", id: "1", at: "2026-12-01T06:00:00Z", bpm: 400 },
        { kind: "hrv", id: "2", at: "2026-12-01T06:00:00Z", ms: 60 },
        { kind: "hrv", id: "2", at: "2026-12-01T06:00:00Z", ms: 61 },
      ]),
    );
    expect(r.records).toHaveLength(3);
    expect(mapHealthRecords(r.records).rejected.map((x) => x.reason)).toEqual(["out_of_range", "duplicate"]);
  });

  it("rejects a document over the record cap and accepts one at the cap", () => {
    const rec = { kind: "resting_hr", id: "x", at: "2026-12-01T06:00:00Z", bpm: 50 };
    const over = parseHealthJson(doc(new Array(HEALTH_JSON_MAX_RECORDS + 1).fill(rec)));
    expect(over).toEqual({ records: [], invalid: [], error: "too_many_records" });
    const at = parseHealthJson(doc(new Array(HEALTH_JSON_MAX_RECORDS).fill(rec)));
    expect(at.error).toBeUndefined();
    expect(at.records).toHaveLength(HEALTH_JSON_MAX_RECORDS);
  });
});
