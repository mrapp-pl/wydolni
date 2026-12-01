import { describe, expect, it } from "vitest";
import { dateParts, formatDecimal, formatKm, parseManualDuration, MAX_MANUAL_DURATION_S } from "./activity-format";
import { daylightForDay, daylightSeries, formatClockMinutes, formatDayLength, latestStartMinutes, warsawOffsetMinutes } from "./daylight";
import { habitStreak, isHabitDone } from "./habits";
import { defaultCalendarYear, isoWeeksInYear, yearCalendar } from "./year-calendar";

describe("activity-format: hostile input", () => {
  it("formatDecimal/formatKm never print NaN or Infinity", () => {
    for (const v of [NaN, Infinity, -Infinity]) {
      expect(formatDecimal(v)).toBe("–");
      expect(formatKm(v)).toBe("–");
    }
    expect(formatKm(0)).toBe("0,00");
    expect(formatKm(1e15)).not.toMatch(/NaN|Infinity/);
  });

  it("formatDecimal does not produce negative zero", () => {
    expect(formatDecimal(-0.001)).toBe("0,0");
    expect(formatDecimal(-0)).toBe("0,0");
  });

  it("parseManualDuration rejects garbage, negatives and 4:60", () => {
    for (const s of ["", " ", "abc", "-5", "NaN", "Infinity", "4:60", "4:75", "1:60:00", "1:2:3:4", "::"]) {
      expect(parseManualDuration(s), s).toEqual({ error: "invalid" });
    }
  });

  it("parseManualDuration caps at 48 h", () => {
    expect(parseManualDuration("2880")).toEqual({ seconds: MAX_MANUAL_DURATION_S });
    expect(parseManualDuration("2881")).toEqual({ error: "tooLong" });
    expect(parseManualDuration("99999999999")).toEqual({ error: "tooLong" });
  });

  it("dateParts handles leap day and invalid shapes", () => {
    expect(dateParts("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29, weekday: 4 });
    expect(dateParts("2026-12-31")?.weekday).toBe(4);
    for (const s of ["", "2026-1-1", "2026-01-01T00:00", " 2026-01-01", "abcd-ef-gh"]) expect(dateParts(s)).toBeNull();
  });
});

describe("daylight: hostile input", () => {
  it("unknown city or invalid date returns null, never throws", () => {
    expect(daylightForDay("atlantyda", "2026-06-21")).toBeNull();
    for (const d of ["", "nie-data", "2026-13-01", "2026-02-30", "2026-6-1"]) {
      expect(() => daylightForDay("warszawa", d), d).not.toThrow();
      expect(daylightForDay("warszawa", d), d).toBeNull();
    }
  });

  it("Warsaw offset flips at DST changes (+60 winter, +120 summer)", () => {
    expect(warsawOffsetMinutes("2026-03-28")).toBe(60);
    expect(warsawOffsetMinutes("2026-03-29")).toBe(120);
    expect(warsawOffsetMinutes("2026-10-24")).toBe(120);
    expect(warsawOffsetMinutes("2026-10-25")).toBe(60);
  });

  it("days around DST keep sane, ordered daylight values", () => {
    for (const date of ["2026-03-28", "2026-03-29", "2026-03-30", "2026-10-24", "2026-10-25", "2026-10-26", "2024-02-29", "2026-12-31", "2027-01-01"]) {
      const d = daylightForDay("warszawa", date);
      expect(d, date).not.toBeNull();
      if (!d) continue;
      expect(d.civilDawn).toBeLessThan(d.sunrise);
      expect(d.sunrise).toBeLessThan(d.sunset);
      expect(d.sunset).toBeLessThan(d.civilDusk);
      expect(d.dayLengthMin).toBeGreaterThan(400);
      expect(d.dayLengthMin).toBeLessThan(1000);
    }
  });

  it("clock formatting wraps and never prints NaN", () => {
    expect(formatClockMinutes(NaN)).toBe("");
    expect(formatClockMinutes(Infinity)).toBe("");
    expect(formatClockMinutes(-1)).toBe("23:59");
    expect(formatClockMinutes(1440)).toBe("0:00");
    expect(formatClockMinutes(59.6)).toBe("1:00");
    expect(formatDayLength(0)).toBe("0 h 00 min");
    expect(formatDayLength(119.6)).toBe("2 h 00 min");
  });

  it("latestStartMinutes rejects zero, negative, NaN, Infinity and over-24h durations", () => {
    const day = daylightForDay("warszawa", "2026-06-21");
    expect(day).not.toBeNull();
    if (!day) return;
    for (const m of [0, -10, NaN, Infinity, -Infinity, 24 * 60 + 1, 1e9]) expect(latestStartMinutes(day, m), String(m)).toBeNull();
    expect(latestStartMinutes(day, 60)).toBe(day.sunset - 60);
    expect(latestStartMinutes(day, day.dayLengthMin + 1)).toBeNull();
  });

  it("daylightSeries survives bad arguments", () => {
    expect(daylightSeries("warszawa", "zle")).toEqual([]);
    expect(daylightSeries("nie-ma", "2026-01-01")).toEqual([]);
    expect(daylightSeries("warszawa", "2026-01-01", 0)).toEqual([]);
    expect(daylightSeries("warszawa", "2026-12-20", 3, 14).map((r) => r.date)).toEqual(["2026-12-20", "2027-01-03", "2027-01-17"]);
  });
});

describe("habits: hostile input", () => {
  it("isHabitDone with NaN/negative steps and targets does not throw", () => {
    for (const steps of [NaN, -1, Infinity, null, undefined, 0]) {
      expect(() => isHabitDone({ kind: "steps", target: 8000, checked: false, steps })).not.toThrow();
    }
    expect(isHabitDone({ kind: "steps", target: 8000, checked: false, steps: NaN })).toBe(false);
    expect(isHabitDone({ kind: "steps", target: 8000, checked: false, steps: -5 })).toBe(false);
    expect(isHabitDone({ kind: "steps", target: 8000, checked: true, steps: 0 })).toBe(true);
  });

  it("streak of empty list is all zeros", () => {
    expect(habitStreak([], "2026-11-30")).toEqual({ current: 0, best: 0, last7: 0, doneToday: false });
  });

  it("streak crosses year boundary and leap day", () => {
    const s = habitStreak(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], "2027-01-02");
    expect(s).toMatchObject({ current: 4, best: 4, doneToday: true });
    const leap = habitStreak(["2024-02-28", "2024-02-29", "2024-03-01"], "2024-03-01");
    expect(leap).toMatchObject({ current: 3, best: 3 });
    const noLeap = habitStreak(["2026-02-28", "2026-03-01"], "2026-03-01");
    expect(noLeap).toMatchObject({ current: 2, best: 2 });
  });

  it("streak across DST days stays consecutive", () => {
    expect(habitStreak(["2026-03-28", "2026-03-29", "2026-03-30"], "2026-03-30").current).toBe(3);
    expect(habitStreak(["2026-10-24", "2026-10-25", "2026-10-26"], "2026-10-26").current).toBe(3);
  });

  it("future days are ignored; duplicates do not inflate; gap resets current but not best", () => {
    expect(habitStreak(["2026-12-01", "2026-12-02"], "2026-11-30")).toEqual({ current: 0, best: 0, last7: 0, doneToday: false });
    expect(habitStreak(["2026-11-30", "2026-11-30", "2026-11-30"], "2026-11-30").best).toBe(1);
    const s = habitStreak(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-29"], "2026-11-30");
    expect(s).toMatchObject({ current: 1, best: 3, doneToday: false });
  });
});

describe("year-calendar: hostile input", () => {
  it("out-of-range, fractional and non-finite years give empty list", () => {
    for (const y of [NaN, Infinity, -Infinity, 0, -2026, 1999, 2101, 2026.5, 1e12]) expect(yearCalendar(y), String(y)).toEqual([]);
  });

  it("range boundaries work", () => {
    expect(yearCalendar(2000).length).toBeGreaterThanOrEqual(52);
    expect(yearCalendar(2100).length).toBeGreaterThanOrEqual(52);
  });

  it("53-week years: 2026 and 2020 have 53, 2025 and 2024 have 52", () => {
    expect(isoWeeksInYear(2026)).toBe(53);
    expect(isoWeeksInYear(2020)).toBe(53);
    expect(isoWeeksInYear(2025)).toBe(52);
    expect(isoWeeksInYear(2024)).toBe(52);
    expect(yearCalendar(2026)).toHaveLength(53);
  });

  it("weeks are contiguous Monday to Sunday, also over the leap year and DST", () => {
    for (const year of [2024, 2026, 2027]) {
      const weeks = yearCalendar(year);
      weeks.forEach((w, i) => {
        expect(w.week).toBe(i + 1);
        expect(dateParts(w.start)?.weekday).toBe(1);
        expect(dateParts(w.end)?.weekday).toBe(0);
        if (i > 0) expect(new Date(`${w.start}T00:00:00Z`).getTime() - new Date(`${weeks[i - 1]?.end}T00:00:00Z`).getTime()).toBe(86_400_000);
      });
    }
    expect(yearCalendar(2026)[0]?.start).toBe("2025-12-29");
    expect(yearCalendar(2026)[52]?.end).toBe("2027-01-03");
  });

  it("defaultCalendarYear flips in November and survives year boundary", () => {
    expect(defaultCalendarYear("2026-10-31")).toBe(2026);
    expect(defaultCalendarYear("2026-11-01")).toBe(2027);
    expect(defaultCalendarYear("2026-12-31")).toBe(2027);
    expect(defaultCalendarYear("2027-01-01")).toBe(2027);
    expect(defaultCalendarYear("2024-02-29")).toBe(2024);
  });
});
