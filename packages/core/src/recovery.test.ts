import { describe, expect, it } from "vitest";
import { type DailyReadings, assessRecovery, isQualityDeclined } from "./recovery";

const codes = (r: { flags: { code: string }[] }) => r.flags.map((f) => f.code);
const thresholds = { rhrMax: 45, hrvMin: 60 };
const ok: DailyReadings = { date: "2026-11-02", rhr: 42, hrv: 70, sleepHours: 7.5, readiness: 80 };

describe("assessRecovery", () => {
  it("dobre dane → brak flag", () => {
    const r = assessRecovery({ readings: [ok], thresholds });
    expect(r).toEqual({ flags: [], suggestEasy: false });
  });

  it("progi indywidualne: RHR i HRV", () => {
    const r = assessRecovery({ readings: [{ ...ok, rhr: 47, hrv: 55 }], thresholds });
    expect(codes(r)).toEqual(["RHR_HIGH", "HRV_LOW"]);
    expect(r.suggestEasy).toBe(true);
    expect(r.flags[0]?.message).toMatch(/Twojego progu 45/);
  });

  it("sleep flag uses the right form of \"dzień\" for 1, 2 and 5 days", () => {
    const night = (date: string) => ({ ...ok, date, sleepHours: 5 });
    const days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"];
    const msg = (n: number) => assessRecovery({ readings: days.slice(0, n).map(night), thresholds: { ...thresholds, sleepDays: n } }).flags.find((f) => f.code === "SLEEP_SHORT")?.message;
    expect(msg(1)).toContain("przez 1 dzień z rzędu");
    expect(msg(2)).toContain("przez 2 dni z rzędu");
    expect(msg(5)).toContain("przez 5 dni z rzędu");
  });

  it("ten sam pomiar bez flagi przy innych progach", () => {
    expect(assessRecovery({ readings: [{ ...ok, rhr: 47 }], thresholds: { rhrMax: 50 } }).flags).toEqual([]);
  });

  it("brak progu = brak oceny danego wskaźnika", () => {
    expect(assessRecovery({ readings: [{ ...ok, rhr: 90, hrv: 10 }], thresholds: {} }).flags).toEqual([]);
  });

  it("sen < 6,5 h przez 2 dni z rzędu (kolejność wpisów dowolna)", () => {
    const readings = [
      { ...ok, date: "2026-11-02", sleepHours: 6 },
      { ...ok, date: "2026-11-01", sleepHours: 6.2 },
    ];
    expect(codes(assessRecovery({ readings, thresholds }))).toEqual(["SLEEP_SHORT"]);
    const oneNight = [{ ...ok, date: "2026-11-01" }, { ...ok, date: "2026-11-02", sleepHours: 6 }];
    expect(assessRecovery({ readings: oneNight, thresholds }).flags).toEqual([]);
  });

  it("gotowość i infekcja", () => {
    const r = assessRecovery({ readings: [{ ...ok, readiness: 40, illness: true }], thresholds });
    expect(codes(r)).toEqual(["READINESS_LOW", "ILLNESS"]);
  });

  it("spadek jakości dwóch akcentów z rzędu", () => {
    const qualitySessions = [
      { date: "2026-10-27", declined: false },
      { date: "2026-10-29", declined: true },
      { date: "2026-11-01", declined: true },
    ];
    expect(codes(assessRecovery({ readings: [ok], qualitySessions, thresholds }))).toEqual(["QUALITY_DECLINE"]);
    expect(
      assessRecovery({ readings: [ok], qualitySessions: qualitySessions.slice(0, 2), thresholds }).flags,
    ).toEqual([]);
  });
});

describe("isQualityDeclined", () => {
  it("wolniej niż plan o więcej niż tolerancja", () => {
    expect(isQualityDeclined({ plannedPaceSecPerKm: 240, actualPaceSecPerKm: 245 })).toBe(true);
    expect(isQualityDeclined({ plannedPaceSecPerKm: 240, actualPaceSecPerKm: 242 })).toBe(false);
  });

  it("to samo tempo przy wyższym tętnie", () => {
    expect(isQualityDeclined({ plannedPaceSecPerKm: 240, actualPaceSecPerKm: 240, expectedHr: 175, actualHr: 180 })).toBe(true);
    expect(isQualityDeclined({ plannedPaceSecPerKm: 240, actualPaceSecPerKm: 240, expectedHr: 175, actualHr: 177 })).toBe(false);
  });
});
