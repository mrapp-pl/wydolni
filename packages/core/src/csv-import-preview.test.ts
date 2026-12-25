import { describe, expect, it } from "vitest";
import { previewOuraText, previewWithingsText } from "./health-import-preview";
import { type WellnessRow } from "./wellness";

const wHead = "Date,Weight (kg),Fat mass (kg)";
const oHead = "date,total_sleep_duration,average_hrv,lowest_heart_rate";

describe("previewWithingsText", () => {
  it("builds a preview with day range, weight count and body fat kept out of the rows", () => {
    const r = previewWithingsText([wHead, "2026-12-01 07:00:00,80.5,16.1", "2026-12-02 07:00:00,80.1,", "nonsense"].join("\n"), []);
    expect(r.problem).toBeNull();
    expect(r.preview.days).toBe(2);
    expect(r.preview.from).toBe("2026-12-01");
    expect(r.preview.to).toBe("2026-12-02");
    expect(r.preview.fieldCounts.weight_kg).toBe(2);
    expect(r.preview.skippedTotal).toBe(1);
    expect(r.bodyFatPct["2026-12-01"]).toBe(20);
    expect(JSON.stringify(r.preview.rows)).not.toContain("fat");
  });
  it("lists a day with a different stored weight as an overwrite", () => {
    const existing = [{ day: "2026-12-01", weight_kg: 79 }] as unknown as WellnessRow[];
    const r = previewWithingsText([wHead, "2026-12-01 07:00:00,80.5,"].join("\n"), existing);
    expect(r.preview.overwrites).toEqual([{ day: "2026-12-01", fields: ["weight_kg"] }]);
    expect(r.preview.newDays).toBe(0);
  });
  it("reports a problem for a file that is not a weight export", () => {
    const r = previewWithingsText("foo,bar\n1,2", []);
    expect(r.problem).toBe("no_weight_column");
    expect(r.preview.days).toBe(0);
  });
});

describe("previewOuraText", () => {
  it("builds a preview from sleep, resting HR and HRV columns", () => {
    const r = previewOuraText([oHead, "2026-12-01,27000,55,48"].join("\n"), []);
    expect(r.problem).toBeNull();
    expect(r.preview.days).toBe(1);
    expect(r.preview.fieldCounts.sleep_minutes).toBe(1);
    expect(r.preview.fieldCounts.resting_hr).toBe(1);
    expect(r.preview.fieldCounts.hrv_ms).toBe(1);
  });
  it("reports a problem for an unknown file", () => {
    expect(previewOuraText("a,b\n1,2", []).problem).not.toBeNull();
  });
});
