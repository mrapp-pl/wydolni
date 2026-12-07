import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { dayVsUsual, signalVsBaseline } from "./signal-baseline";
import type { WellnessRow } from "./wellness";

const TODAY = "2026-12-07";
const history = (n: number, f: (i: number) => Partial<WellnessRow>): WellnessRow[] =>
  Array.from({ length: n }, (_, i) => ({ day: addDays(TODAY, -(i + 1)), ...f(i) }));
const get = (r: ReturnType<typeof signalVsBaseline>, k: string) => r.find((x) => x.key === k)!;

describe("signalVsBaseline", () => {
  it("states the difference against the median of the previous days", () => {
    const rows: WellnessRow[] = [...history(20, () => ({ resting_hr: 50, hrv_ms: 60, sleep_minutes: 450 })), { day: TODAY, resting_hr: 53, hrv_ms: 55, sleep_minutes: 390 }];
    const r = signalVsBaseline(rows, TODAY);
    expect(r.map((x) => x.key)).toEqual(["rhr", "hrv", "sleep"]);
    expect(get(r, "rhr")).toEqual({ key: "rhr", state: "ok", value: 53, usual: 50, diff: 3, direction: "above" });
    expect(get(r, "hrv")).toMatchObject({ usual: 60, diff: 5, direction: "below" });
    expect(get(r, "sleep")).toMatchObject({ value: 6.5, usual: 7.5, diff: 1, direction: "below" });
  });

  it("uses the median, so one outlier does not move the baseline", () => {
    const rows = [...history(19, () => ({ resting_hr: 50 })), { day: addDays(TODAY, -20), resting_hr: 90 }, { day: TODAY, resting_hr: 50 }];
    expect(get(signalVsBaseline(rows, TODAY), "rhr")).toMatchObject({ usual: 50, diff: 0, direction: "same" });
  });

  it("excludes today and ignores nulls and days older than 28", () => {
    const old = { day: addDays(TODAY, -40), resting_hr: 100 };
    const rows = [...history(14, () => ({ resting_hr: 50, hrv_ms: null })), old, { day: TODAY, resting_hr: 70, hrv_ms: 40 }];
    const r = signalVsBaseline(rows, TODAY);
    expect(get(r, "rhr")).toMatchObject({ state: "ok", usual: 50, diff: 20 });
    expect(get(r, "hrv")).toEqual({ key: "hrv", state: "noBaseline", value: 40 });
  });

  it("needs 14 baseline days", () => {
    const rows = [...history(13, () => ({ resting_hr: 50 })), { day: TODAY, resting_hr: 55 }];
    expect(get(signalVsBaseline(rows, TODAY), "rhr")).toEqual({ key: "rhr", state: "noBaseline", value: 55 });
    expect(get(signalVsBaseline([...history(14, () => ({ resting_hr: 50 })), { day: TODAY, resting_hr: 55 }], TODAY), "rhr").state).toBe("ok");
  });

  it("reports noToday when nothing is logged for the day", () => {
    const rows = history(20, () => ({ resting_hr: 50 }));
    expect(signalVsBaseline(rows, TODAY).every((x) => x.state === "noToday")).toBe(true);
    expect(signalVsBaseline([], TODAY)).toHaveLength(3);
  });

  it("averages the two middle values for an even count and rounds sleep to 0.1 h", () => {
    const rows = [...history(14, (i) => ({ sleep_minutes: i % 2 === 0 ? 420 : 435 })), { day: TODAY, sleep_minutes: 400 }];
    expect(get(signalVsBaseline(rows, TODAY), "sleep")).toMatchObject({ value: 6.7, usual: 7.1, diff: 0.4, direction: "below" });
  });
});

describe("dayVsUsual", () => {
  it("returns only logged values with at least 10 baseline days, weight included", () => {
    const rows: WellnessRow[] = [...history(10, () => ({ weight_kg: 70, sleep_minutes: 400 })), { day: TODAY, weight_kg: 70.4, sleep_minutes: 430 }];
    const r = dayVsUsual(rows, TODAY);
    expect(r.map((x) => x.key)).toEqual(["sleep", "weight"]);
    expect(r[0]).toMatchObject({ value: 7.2, usual: 6.7, diff: 0.5, direction: "above" });
    expect(r[1]).toMatchObject({ value: 70.4, usual: 70, diff: 0.4, direction: "above" });
  });
  it("is empty with fewer than 10 days of history or nothing logged that day", () => {
    expect(dayVsUsual([...history(9, () => ({ weight_kg: 70 })), { day: TODAY, weight_kg: 71 }], TODAY)).toEqual([]);
    expect(dayVsUsual(history(20, () => ({ weight_kg: 70 })), TODAY)).toEqual([]);
  });
  it("leaves the readiness rows unchanged (three signals, no weight)", () => {
    const rows: WellnessRow[] = [...history(20, () => ({ weight_kg: 70, resting_hr: 50 })), { day: TODAY, weight_kg: 71, resting_hr: 50 }];
    expect(signalVsBaseline(rows, TODAY).map((x) => x.key)).toEqual(["rhr", "hrv", "sleep"]);
  });
});
