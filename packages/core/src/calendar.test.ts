import { describe, expect, it } from "vitest";
import {
  addDays,
  dayChanged,
  followToday,
  addMonths,
  daysBetween,
  formatDayLabel,
  weekRangeLabels,
  formatMonthLabel,
  weekdayShort,
  isIsoDate,
  linkedDay,
  isoWeekday,
  monthGrid,
  nextMonday,
  startOfWeek,
  todayLocal,
  weekDates,
} from "./calendar";

describe("calendar", () => {
  it("niemożliwe daty rzucają błąd zamiast cicho się przesuwać", () => {
    for (const bad of ["2027-02-31", "2026-04-31", "2027-02-29", "2026-13-01", "2026-00-10", "2026-01-00"]) {
      expect(() => addDays(bad, 0), bad).toThrow("Niepoprawna data");
      expect(() => daysBetween(bad, "2026-01-01"), bad).toThrow("Niepoprawna data");
      expect(() => daysBetween("2026-01-01", bad), bad).toThrow("Niepoprawna data");
      expect(() => isoWeekday(bad), bad).toThrow("Niepoprawna data");
    }
  });

  it("poprawne daty działają jak dotąd, także 29 lutego i lata < 100", () => {
    expect(addDays("2028-02-29", 0)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    expect(addDays("0050-03-01", -1)).toBe("0050-02-28");
    expect(daysBetween("0050-01-01", "0050-01-31")).toBe(30);
  });

  it("dziś liczy w strefie Europe/Warsaw, nie w UTC", () => {
    // 23:30 UTC 2 listopada = 00:30 3 listopada w Warszawie (CET, UTC+1)
    expect(todayLocal(new Date(Date.UTC(2026, 10, 2, 23, 30)))).toBe("2026-11-03");
    // latem UTC+2: 22:30 UTC = 00:30 następnego dnia
    expect(todayLocal(new Date(Date.UTC(2026, 6, 10, 22, 30)))).toBe("2026-07-11");
    expect(todayLocal(new Date(Date.UTC(2026, 6, 10, 21, 30)))).toBe("2026-07-10");
  });

  it("dodaje dni przez granice miesięcy, lat i zmianę czasu", () => {
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-11-02", "2027-01-11")).toBe(70);
    expect(daysBetween("2026-11-10", "2026-11-02")).toBe(-8);
  });

  it("tydzień od poniedziałku", () => {
    expect(isoWeekday("2026-11-02")).toBe(1);
    expect(isoWeekday("2026-11-08")).toBe(7);
    expect(startOfWeek("2026-11-08")).toBe("2026-11-02");
    expect(nextMonday("2026-11-02")).toBe("2026-11-02");
    expect(nextMonday("2026-11-03")).toBe("2026-11-09");
    expect(weekDates("2026-11-05")).toEqual([
      "2026-11-02",
      "2026-11-03",
      "2026-11-04",
      "2026-11-05",
      "2026-11-06",
      "2026-11-07",
      "2026-11-08",
    ]);
  });

  it("siatka miesiąca to pełne tygodnie", () => {
    const grid = monthGrid("2026-11-15");
    expect(grid[0]![0]).toBe("2026-10-26");
    expect(grid.at(-1)![6]).toBe("2026-12-06");
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-01");
  });

  it("waliduje daty", () => {
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-1-1")).toBe(false);
  });

  it("dayChanged: zmiana dnia po wznowieniu, brak zmiany tego samego dnia i przed pierwszym wczytaniem", () => {
    expect(dayChanged("2026-12-02", "2026-12-03")).toBe(true);
    expect(dayChanged("2026-12-03", "2026-12-03")).toBe(false);
    expect(dayChanged(null, "2026-12-03")).toBe(false);
  });

  it("followToday: po północy przechodzi na nowy dzień tylko z dawnego „dzisiaj”", () => {
    expect(followToday("2026-12-06", "2026-12-06", "2026-12-07")).toBe("2026-12-07");
    expect(followToday("2026-12-01", "2026-12-06", "2026-12-07")).toBe("2026-12-01"); // wybrany świadomie
    expect(followToday("2026-12-06", "2026-12-06", "2026-12-06")).toBe("2026-12-06");
    expect(followToday("2026-12-06", null, "2026-12-07")).toBe("2026-12-06");
  });
});

describe("Polish day labels", () => {
  it("formats the named styles", () => {
    expect(formatDayLabel("2026-11-02")).toBe("poniedziałek, 2 listopada 2026");
    expect(formatDayLabel("2026-11-02", "weekdayDate")).toBe("poniedziałek, 2 listopada");
    expect(formatDayLabel("2026-11-02", "weekdayDateShort")).toBe("pon., 2 listopada");
    expect(formatDayLabel("2026-11-02", "dateLong")).toBe("2 listopada 2026");
    expect(formatDayLabel("2026-11-02", "dayMonthShort")).toMatch(/^2 lis/);
  });
  it("accepts one-off Intl options and does not shift across the date line", () => {
    expect(formatDayLabel("2026-01-01", { day: "numeric", month: "long" })).toBe("1 stycznia");
    expect(formatDayLabel("2026-03-29")).toBe("niedziela, 29 marca 2026"); // DST change day
  });
  it("returns invalid input unchanged", () => {
    expect(formatDayLabel("nope")).toBe("nope");
    expect(formatDayLabel("2027-02-31")).toBe("2027-02-31");
  });
  it("formats months from YYYY-MM and from a day", () => {
    expect(formatMonthLabel("2026-11")).toBe("listopad 2026");
    expect(formatMonthLabel("2026-11-17")).toBe("listopad 2026");
    expect(formatMonthLabel("bad")).toBe("bad");
  });
  it("gives the short weekday", () => {
    expect(weekdayShort("2026-11-02")).toBe("pon.");
    expect(weekdayShort("2026-11-08")).toBe("niedz.");
  });
});

describe("weekRangeLabels", () => {
  it("labels the first and last day of a week row", () => {
    const r = weekRangeLabels(weekDates("2026-11-04").map((date) => ({ date })));
    expect(r?.from).toMatch(/^2 lis/);
    expect(r?.to).toMatch(/^8 lis/);
  });

  it("is null for no week or an empty row", () => {
    expect(weekRangeLabels(null)).toBeNull();
    expect(weekRangeLabels([])).toBeNull();
  });
});

describe("linkedDay", () => {
  it("takes a real day of a sensible year from an address, otherwise nothing", () => {
    expect(linkedDay("2026-12-01")).toBe("2026-12-01");
    for (const wrong of [null, undefined, "", "jutro", "2026-02-30", "0000-01-01", "0000-03-15", "1999-12-31", "2101-01-01", "9999-12-31"]) expect(linkedDay(wrong)).toBeNull();
  });
});
