import { describe, expect, it } from "vitest";
import { startCountdown } from "./start-countdown";

describe("startCountdown", () => {
  it("liczy tygodnie i dni do startu", () => {
    expect(startCountdown("2026-12-01", "2027-02-23")).toEqual({ status: "future", totalDays: 84, weeks: 12, days: 0 });
    expect(startCountdown("2026-12-01", "2027-02-27")).toEqual({ status: "future", totalDays: 88, weeks: 12, days: 4 });
    expect(startCountdown("2026-12-01", "2026-12-02")).toEqual({ status: "future", totalDays: 1, weeks: 0, days: 1 });
  });
  it("przełom roku i rok przestępny", () => {
    expect(startCountdown("2026-12-31", "2027-01-01")?.totalDays).toBe(1);
    expect(startCountdown("2028-02-28", "2028-03-01")?.totalDays).toBe(2);
    expect(startCountdown("2027-02-28", "2027-03-01")?.totalDays).toBe(1);
  });
  it("zmiana czasu nie przesuwa wyniku", () => {
    // 2027-03-28 — przejście na czas letni w Polsce
    expect(startCountdown("2027-03-27", "2027-03-29")?.totalDays).toBe(2);
    expect(startCountdown("2027-10-30", "2027-11-01")?.totalDays).toBe(2);
  });
  it("start dziś i w przeszłości", () => {
    expect(startCountdown("2026-12-01", "2026-12-01")).toEqual({ status: "today", totalDays: 0, weeks: 0, days: 0 });
    expect(startCountdown("2026-12-01", "2026-11-30")).toEqual({ status: "past", totalDays: -1, weeks: 0, days: 0 });
  });
  it("niepoprawna data → null", () => {
    expect(startCountdown("2026-12-01", "")).toBeNull();
    expect(startCountdown("2026-12-01", "2027-02-30")).toBeNull();
    expect(startCountdown("abc", "2027-01-01")).toBeNull();
  });
});
