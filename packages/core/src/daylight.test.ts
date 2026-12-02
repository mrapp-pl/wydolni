import { describe, expect, it } from "vitest";
import {
  DAYLIGHT_CITIES,
  daylightForDay,
  daylightSeries,
  formatClockMinutes,
  formatDayLength,
  latestStartMinutes,
  warsawOffsetMinutes,
} from "./daylight";

const near = (actual: number, h: number, m: number, tol = 2) => expect(Math.abs(actual - (h * 60 + m))).toBeLessThanOrEqual(tol);

describe("daylightForDay", () => {
  it("Warszawa 21.12.2026: wschód ~7:43, zachód ~15:26 (±2 min wobec tablic astronomicznych)", () => {
    const d = daylightForDay("warszawa", "2026-12-21")!;
    near(d.sunrise, 7, 43);
    near(d.sunset, 15, 26);
    near(d.civilDusk, 16, 5, 3);
    expect(formatDayLength(d.dayLengthMin)).toMatch(/^7 h 4[2-3] min$/);
  });

  it("Warszawa 21.06.2027: wschód ~4:14, zachód ~21:01 (czas letni)", () => {
    const d = daylightForDay("warszawa", "2027-06-21")!;
    near(d.sunrise, 4, 14);
    near(d.sunset, 21, 1);
  });

  it("zmiana czasu: 27 → 28.03.2027 przesuwa zegar o godzinę", () => {
    expect(warsawOffsetMinutes("2027-03-27")).toBe(60);
    expect(warsawOffsetMinutes("2027-03-28")).toBe(120);
    expect(warsawOffsetMinutes("2027-10-30")).toBe(120);
    expect(warsawOffsetMinutes("2027-10-31")).toBe(60);
    const a = daylightForDay("warszawa", "2027-03-27")!;
    const b = daylightForDay("warszawa", "2027-03-28")!;
    expect(b.sunset - a.sunset).toBeGreaterThan(60);
    expect(b.sunset - a.sunset).toBeLessThan(63);
  });

  it("na wschodzie Polski zachód jest wcześniej niż na zachodzie (w grudniu Gdańsk vs Zielona Góra)", () => {
    const east = daylightForDay("bialystok", "2026-12-21")!;
    const west = daylightForDay("zielona-gora", "2026-12-21")!;
    expect(east.sunset).toBeLessThan(west.sunset);
  });

  it("zmierzch cywilny kończy się po zachodzie, a świt zaczyna przed wschodem", () => {
    for (const c of DAYLIGHT_CITIES) {
      const d = daylightForDay(c.id, "2026-12-21")!;
      expect(d.civilDawn).toBeLessThan(d.sunrise);
      expect(d.civilDusk).toBeGreaterThan(d.sunset);
    }
  });

  it("nieznane miasto albo zła data → null", () => {
    expect(daylightForDay("nibylandia", "2026-12-21")).toBeNull();
    expect(daylightForDay("warszawa", "2026-02-30")).toBeNull();
  });
});

describe("formatClockMinutes / formatDayLength", () => {
  it("brak „:60” i zawijanie doby", () => {
    expect(formatClockMinutes(7 * 60 + 59.6)).toBe("8:00");
    expect(formatClockMinutes(15 * 60 + 5)).toBe("15:05");
    expect(formatClockMinutes(1440 + 5)).toBe("0:05");
    expect(formatClockMinutes(Number.NaN)).toBe("");
    expect(formatDayLength(7 * 60 + 59.6)).toBe("8 h 00 min");
  });
});

describe("latestStartMinutes", () => {
  const day = daylightForDay("warszawa", "2026-12-21")!;
  it("godzinny bieg musi zacząć się godzinę przed zachodem", () => {
    expect(latestStartMinutes(day, 60)).toBeCloseTo(day.sunset - 60, 6);
    expect(latestStartMinutes(day, 60, "civilDusk")).toBeCloseTo(day.civilDusk - 60, 6);
  });
  it("bieg dłuższy niż dzień się nie mieści; złe dane → null", () => {
    expect(latestStartMinutes(day, 600)).toBeNull();
    expect(latestStartMinutes(day, 0)).toBeNull();
    expect(latestStartMinutes(day, -5)).toBeNull();
    expect(latestStartMinutes(day, Number.NaN)).toBeNull();
  });
});

describe("daylightSeries", () => {
  it("9 wierszy co 14 dni od podanej daty; dni rosną po przesileniu", () => {
    const rows = daylightSeries("warszawa", "2026-12-21");
    expect(rows).toHaveLength(9);
    expect(rows[1]!.date).toBe("2027-01-04");
    expect(rows[8]!.date).toBe("2027-04-12");
    expect(rows[8]!.dayLengthMin).toBeGreaterThan(rows[0]!.dayLengthMin);
  });
  it("out-of-range count or step returns [] without hanging or throwing", () => {
    for (const count of [Infinity, 1e9, NaN, 0, -3, 2.5, 61]) {
      expect(daylightSeries("warszawa", "2026-12-21", count), `count ${count}`).toEqual([]);
    }
    for (const step of [NaN, 0, -14, Infinity, 367]) {
      expect(daylightSeries("warszawa", "2026-12-21", 9, step), `step ${step}`).toEqual([]);
    }
  });
  it("accepts the boundary values", () => {
    expect(daylightSeries("warszawa", "2026-12-21", 60, 1)).toHaveLength(60);
    expect(daylightSeries("warszawa", "2026-12-21", 1, 366)).toHaveLength(1);
  });
  it("błędne wejście → pusta lista", () => {
    expect(daylightSeries("x", "2026-12-21")).toEqual([]);
    expect(daylightSeries("warszawa", "zła")).toEqual([]);
  });
});
