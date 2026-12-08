import { describe, expect, it } from "vitest";
import { readinessInputsCheck } from "./readiness-inputs";
import type { WellnessRow } from "./wellness";

const TODAY = "2026-12-08";
const row = (day: string, p: Partial<WellnessRow> = {}): WellnessRow => ({
  day,
  resting_hr: null,
  hrv_ms: null,
  sleep_minutes: null,
  weight_kg: null,
  steps: null,
  ...p,
});

describe("readinessInputsCheck (#1777)", () => {
  it("suggests nothing when every input is fresh", () => {
    const r = readinessInputsCheck([row(TODAY, { resting_hr: 50, hrv_ms: 80, sleep_minutes: 450 })], TODAY);
    expect(r.suggest).toBeNull();
    expect(r.allMissing).toBe(false);
    expect(r.inputs.every((i) => i.state === "fresh")).toBe(true);
  });

  it("suggests the one missing input", () => {
    expect(readinessInputsCheck([row(TODAY, { resting_hr: 50, sleep_minutes: 450 })], TODAY).suggest).toBe("hrv");
    expect(readinessInputsCheck([row(TODAY, { hrv_ms: 80, sleep_minutes: 450 })], TODAY).suggest).toBe("rhr");
    expect(readinessInputsCheck([row(TODAY, { hrv_ms: 80, resting_hr: 50 })], TODAY).suggest).toBe("sleep");
  });

  it("treats an entry older than 3 days as stale, exactly 3 days as fresh", () => {
    const stale = readinessInputsCheck([row("2026-12-04", { sleep_minutes: 400, resting_hr: 50, hrv_ms: 80 })], TODAY);
    expect(stale.inputs[0]).toEqual({ key: "sleep", state: "stale", ageDays: 4 });
    expect(stale.suggest).toBe("sleep");
    const edge = readinessInputsCheck([row("2026-12-05", { sleep_minutes: 400, resting_hr: 50, hrv_ms: 80 })], TODAY);
    expect(edge.inputs[0]).toEqual({ key: "sleep", state: "fresh", ageDays: 3 });
    expect(edge.suggest).toBeNull();
  });

  it("uses the latest entry per input and ignores future days and non-finite values", () => {
    const r = readinessInputsCheck(
      [row("2026-12-01", { sleep_minutes: 400 }), row("2026-12-07", { sleep_minutes: 410 }), row("2026-12-09", { hrv_ms: 70 }), row(TODAY, { resting_hr: Number.NaN })],
      TODAY,
    );
    expect(r.inputs).toEqual([
      { key: "sleep", state: "fresh", ageDays: 1 },
      { key: "rhr", state: "missing" },
      { key: "hrv", state: "missing" },
    ]);
  });

  it("reports nothing at all", () => {
    const r = readinessInputsCheck([], TODAY);
    expect(r.allMissing).toBe(true);
    expect(r.suggest).toBe("sleep");
  });

  it("prefers sleep over resting HR over HRV when several are stale", () => {
    expect(readinessInputsCheck([row("2026-11-20", { sleep_minutes: 1, resting_hr: 50, hrv_ms: 80 })], TODAY).suggest).toBe("sleep");
    expect(readinessInputsCheck([row(TODAY, { sleep_minutes: 400 })], TODAY).suggest).toBe("rhr");
  });
});
