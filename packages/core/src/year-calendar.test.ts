import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { defaultCalendarYear, isoWeeksInYear, yearCalendar } from "./year-calendar";

describe("isoWeeksInYear", () => {
  it("lata z 53 tygodniami (1 stycznia w czwartek albo przestępny w środę)", () => {
    for (const y of [2015, 2020, 2026, 2032]) expect(isoWeeksInYear(y), String(y)).toBe(53);
  });
  it("pozostałe lata mają 52", () => {
    for (const y of [2025, 2027, 2028, 2029, 2030, 2031]) expect(isoWeeksInYear(y), String(y)).toBe(52);
  });
});

describe("yearCalendar", () => {
  it("2027: 52 tygodnie, tydzień 1 od poniedziałku 4 stycznia", () => {
    const w = yearCalendar(2027);
    expect(w).toHaveLength(52);
    expect(w[0]).toEqual({ week: 1, start: "2027-01-04", end: "2027-01-10" });
    expect(w.at(-1)).toEqual({ week: 52, start: "2027-12-27", end: "2028-01-02" });
  });

  it("2028 (przestępny): tydzień 1 od 3 stycznia, 52 tygodnie", () => {
    const w = yearCalendar(2028);
    expect(w).toHaveLength(52);
    expect(w[0]?.start).toBe("2028-01-03");
  });

  it("2026 ma 53 tygodnie, tydzień 53 zahacza o styczeń 2027", () => {
    const w = yearCalendar(2026);
    expect(w).toHaveLength(53);
    expect(w[0]?.start).toBe("2025-12-29");
    expect(w.at(-1)).toEqual({ week: 53, start: "2026-12-28", end: "2027-01-03" });
  });

  it("tygodnie są ciągłe i zaczynają się w poniedziałek", () => {
    for (const y of [2026, 2027, 2028, 2032]) {
      const w = yearCalendar(y);
      w.forEach((x, i) => {
        expect(x.week).toBe(i + 1);
        if (i > 0) expect(x.start).toBe(addDays(w[i - 1]?.end ?? "", 1));
      });
    }
  });

  it("zły rok = pusta lista", () => {
    expect(yearCalendar(1999)).toEqual([]);
    expect(yearCalendar(2101)).toEqual([]);
    expect(yearCalendar(2027.5)).toEqual([]);
    expect(yearCalendar(Number.NaN)).toEqual([]);
  });
});

describe("defaultCalendarYear", () => {
  it("od listopada proponuje następny rok", () => {
    expect(defaultCalendarYear("2026-11-30")).toBe(2027);
    expect(defaultCalendarYear("2026-12-31")).toBe(2027);
  });
  it("wcześniej — bieżący", () => {
    expect(defaultCalendarYear("2027-01-01")).toBe(2027);
    expect(defaultCalendarYear("2026-10-31")).toBe(2026);
  });
});
