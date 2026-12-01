import { describe, expect, it } from "vitest";
import { addDays, addMonths, dayRange, daysBetween, isIsoDate, isoWeekday, monthGrid, nextMonday, startOfWeek, todayLocal, weekDates } from "./calendar";
import { clockAfter, convertDistance, evenSplits, formatDecimal, formatDistance, paceFromSpeedKmh, parseClock, parseDecimal, parseTimeOfDay, solvePaceTimeDistance, speedKmh, speedPaceTable } from "./calculators";
import { approxDuration, formatDuration, formatPace, paceFrom, parseDuration } from "./time";
import { fitnessIndex, timeForFitnessIndex } from "./paces";

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

describe("todayLocal — Europe/Warsaw, zmiana czasu i granice doby", () => {
  it("noc po północy lokalnej (UTC jeszcze poprzedni dzień) to już nowy dzień", () => {
    expect(todayLocal(new Date("2026-01-14T23:30:00Z"))).toBe("2026-01-15");
    expect(todayLocal(new Date("2026-06-30T22:00:00Z"))).toBe("2026-07-01");
    expect(todayLocal(new Date("2026-06-30T21:59:59Z"))).toBe("2026-06-30");
  });

  it("zimą północ lokalna to 23:00 UTC", () => {
    expect(todayLocal(new Date("2026-01-14T22:59:59Z"))).toBe("2026-01-14");
    expect(todayLocal(new Date("2026-01-14T23:00:00Z"))).toBe("2026-01-15");
  });

  it("wiosna: 2026-03-29 ma 23 godziny (02:00 CET → 03:00 CEST)", () => {
    expect(todayLocal(new Date("2026-03-28T22:59:59Z"))).toBe("2026-03-28");
    expect(todayLocal(new Date("2026-03-28T23:00:00Z"))).toBe("2026-03-29");
    expect(todayLocal(new Date("2026-03-29T21:59:59Z"))).toBe("2026-03-29");
    expect(todayLocal(new Date("2026-03-29T22:00:00Z"))).toBe("2026-03-30");
    const ms = Date.parse("2026-03-29T22:00:00Z") - Date.parse("2026-03-28T23:00:00Z");
    expect(ms / 3_600_000).toBe(23);
  });

  it("wiosna: godzina przeskoku nie zmienia dnia", () => {
    expect(todayLocal(new Date("2026-03-29T00:59:59Z"))).toBe("2026-03-29");
    expect(todayLocal(new Date("2026-03-29T01:00:00Z"))).toBe("2026-03-29");
  });

  it("jesień: 2026-10-25 ma 25 godzin (03:00 CEST → 02:00 CET)", () => {
    expect(todayLocal(new Date("2026-10-24T21:59:59Z"))).toBe("2026-10-24");
    expect(todayLocal(new Date("2026-10-24T22:00:00Z"))).toBe("2026-10-25");
    expect(todayLocal(new Date("2026-10-25T22:59:59Z"))).toBe("2026-10-25");
    expect(todayLocal(new Date("2026-10-25T23:00:00Z"))).toBe("2026-10-26");
    const ms = Date.parse("2026-10-25T23:00:00Z") - Date.parse("2026-10-24T22:00:00Z");
    expect(ms / 3_600_000).toBe(25);
  });

  it("jesień: powtórzona godzina 02:xx (CEST i CET) to ten sam dzień", () => {
    expect(todayLocal(new Date("2026-10-25T00:30:00Z"))).toBe("2026-10-25");
    expect(todayLocal(new Date("2026-10-25T01:30:00Z"))).toBe("2026-10-25");
  });

  it("rok przestępny i przełom roku", () => {
    expect(todayLocal(new Date("2028-02-28T23:00:00Z"))).toBe("2028-02-29");
    expect(todayLocal(new Date("2028-02-29T23:00:00Z"))).toBe("2028-03-01");
    expect(todayLocal(new Date("2026-12-31T23:00:00Z"))).toBe("2027-01-01");
    expect(todayLocal(new Date("2026-12-31T22:59:59Z"))).toBe("2026-12-31");
  });

  it("w odróżnieniu od toISOString().slice(0,10) liczy dzień lokalnie", () => {
    const d = new Date("2026-07-01T00:30:00+02:00");
    expect(d.toISOString().slice(0, 10)).toBe("2026-06-30");
    expect(todayLocal(d)).toBe("2026-07-01");
  });

  it("własna strefa i nieznana strefa nie rzucają", () => {
    expect(todayLocal(new Date("2026-06-30T22:00:00Z"), "UTC")).toBe("2026-06-30");
    expect(todayLocal(new Date("2026-06-30T22:00:00Z"), "Pacific/Auckland")).toBe("2026-07-01");
    expect(() => todayLocal(new Date("2026-06-30T12:00:00Z"), "Nie/Ma")).not.toThrow();
    expect(todayLocal(new Date("2026-06-30T12:00:00Z"), "Nie/Ma")).toMatch(ISO_RE);
  });
});

describe("calendar — arytmetyka dat", () => {
  it("rok przestępny: 2028 tak, 2100 nie, 2000 tak", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2100-02-29")).toBe(false);
    expect(isIsoDate("2000-02-29")).toBe(true);
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(daysBetween("2028-01-01", "2029-01-01")).toBe(366);
    expect(daysBetween("2026-01-01", "2027-01-01")).toBe(365);
  });

  it("odrzuca niepoprawne daty tekstowe", () => {
    for (const bad of ["", "2026-13-01", "2026-00-10", "2026-04-31", "2026-4-1", "2026-04-01T00:00", " 2026-04-01", "2026/04/01", "abc", "2026-04-00"]) {
      expect(isIsoDate(bad), bad).toBe(false);
    }
  });

  it("doba przez zmianę czasu liczy się jako pełny dzień (23 h / 25 h)", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(daysBetween("2026-03-29", "2026-03-29")).toBe(0);
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addDays("2026-10-24", 1)).toBe("2026-10-25");
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
    expect(dayRange("2026-03-30", 3)).toEqual(["2026-03-28", "2026-03-29", "2026-03-30"]);
    expect(dayRange("2026-10-26", 3)).toEqual(["2026-10-24", "2026-10-25", "2026-10-26"]);
  });

  it("zero, ujemne i duże przesunięcia", () => {
    expect(addDays("2026-05-10", 0)).toBe("2026-05-10");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-01", 365)).toBe("2027-01-01");
    expect(daysBetween("2027-01-01", "2026-01-01")).toBe(-365);
  });

  it("dayRange: zero, ujemne i puste", () => {
    expect(dayRange("2026-05-10", 0)).toEqual([]);
    expect(dayRange("2026-05-10", -5)).toEqual([]);
    expect(dayRange("2026-05-10", 1)).toEqual(["2026-05-10"]);
  });

  // #563 — błąd zamiast "0NaN-NaN-NaN"
  it("NaN/Infinity/ogromne przesunięcie nie daje śmieciowej daty", () => {
    for (const n of [NaN, Infinity, -Infinity, 1e9]) {
      expect(() => addDays("2026-01-01", n)).toThrow();
      expect(() => addMonths("2026-01-01", n)).toThrow();
    }
    expect(() => todayLocal(new Date(NaN))).toThrow();
  });

  it("niepoprawna data w arytmetyce rzuca czytelny błąd zamiast cichego NaN", () => {
    expect(() => addDays("nie-data", 1)).toThrow();
    expect(() => daysBetween("2026-01-01", "")).toThrow();
  });

  it("tydzień ISO przez przełom roku i dni zmiany czasu", () => {
    expect(isoWeekday("2026-03-29")).toBe(7);
    expect(isoWeekday("2026-10-25")).toBe(7);
    expect(startOfWeek("2026-03-29")).toBe("2026-03-23");
    expect(startOfWeek("2026-01-01")).toBe("2025-12-29");
    expect(startOfWeek("2024-03-01")).toBe("2024-02-26");
    expect(nextMonday("2026-03-29")).toBe("2026-03-30");
    expect(nextMonday("2026-03-30")).toBe("2026-03-30");
    const week = weekDates("2026-10-25");
    expect(week).toHaveLength(7);
    expect(week[0]).toBe("2026-10-19");
    expect(week[6]).toBe("2026-10-25");
    expect(new Set(week).size).toBe(7);
  });

  it("addMonths: styczeń/grudzień, 31. dzień i przesunięcia ujemne", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-01");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-01");
    expect(addMonths("2026-05-31", 0)).toBe("2026-05-01");
    expect(addMonths("2026-01-31", 12)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", -25)).toBe("2023-12-01");
  });

  it("monthGrid: luty 2027 (4 wiersze), luty 2028 (przestępny), miesiące ze zmianą czasu", () => {
    const feb2027 = monthGrid("2027-02-10");
    expect(feb2027).toHaveLength(4);
    expect(feb2027[0]?.[0]).toBe("2027-02-01");
    expect(feb2027[3]?.[6]).toBe("2027-02-28");
    const feb2028 = monthGrid("2028-02-15");
    expect(feb2028.flat()).toContain("2028-02-29");
    for (const row of feb2028) expect(row).toHaveLength(7);
    for (const row of monthGrid("2026-03-10")) {
      expect(row).toHaveLength(7);
      expect(row[0] ? isoWeekday(row[0]) : 0).toBe(1);
    }
    expect(monthGrid("2026-03-10").flat()).toContain("2026-03-29");
    expect(monthGrid("2026-10-10").flat()).toContain("2026-10-25");
  });
});

describe("czas i tempo — wartości graniczne", () => {
  it("formatPace nigdy nie daje „:60” (zaokrąglenie w górę przenosi do minut/godzin)", () => {
    expect(formatPace(299.5)).toBe("5:00");
    expect(formatPace(299.49)).toBe("4:59");
    expect(formatPace(59.5)).toBe("1:00");
    expect(formatPace(3599.5)).toBe("1:00:00");
    // Jedna asercja na końcu: ~40 tys. wywołań expect() w pętli przekraczało limit 5 s na wolnym runnerze CI.
    const bad: string[] = [];
    for (let t = 0.5; t < 7300; t += 0.37) {
      if (/:60/.test(formatPace(t)) || /:60/.test(formatDuration(t))) bad.push(String(t));
    }
    expect(bad).toEqual([]);
  });

  it("formatPace/formatDuration: 0, ujemne, NaN, Infinity", () => {
    expect(formatPace(0)).toBe("--:--");
    expect(formatPace(-1)).toBe("--:--");
    expect(formatPace(NaN)).toBe("--:--");
    expect(formatPace(Infinity)).toBe("--:--");
    expect(formatPace(-Infinity)).toBe("--:--");
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(-0.4)).toBe("--:--");
    expect(formatDuration(0.4)).toBe("0:00");
    expect(formatDuration(NaN)).toBe("--:--");
    expect(formatDuration(Infinity)).toBe("--:--");
  });

  it("formatDuration: doba, ponad 24 h i ogromne wartości bez NaN", () => {
    expect(formatDuration(86_399)).toBe("23:59:59");
    expect(formatDuration(86_400)).toBe("24:00:00");
    expect(formatDuration(100 * 3600)).toBe("100:00:00");
    expect(formatDuration(1e12)).not.toMatch(/NaN|Infinity/);
  });

  it("paceFrom: zero, ujemne, NaN, Infinity", () => {
    expect(paceFrom(0, 10)).toBeNull();
    expect(paceFrom(100, 0)).toBeNull();
    expect(paceFrom(-100, 10)).toBeNull();
    expect(paceFrom(100, -10)).toBeNull();
    expect(paceFrom(NaN, 10)).toBeNull();
    expect(paceFrom(100, NaN)).toBeNull();
    expect(paceFrom(2400, 10)).toBe(240);
  });

  it("approxDuration: granice kroku i wartości niepoprawne", () => {
    expect(approxDuration(0)).toBeNull();
    expect(approxDuration(-60)).toBeNull();
    expect(approxDuration(NaN)).toBeNull();
    expect(approxDuration(Infinity)).toBeNull();
    expect(approxDuration(600, 0)).toBeNull();
    expect(approxDuration(600, -5)).toBeNull();
    expect(approxDuration(600, NaN)).toBeNull();
    expect(approxDuration(1)).toEqual({ hours: 0, minutes: 5 });
    expect(approxDuration(3570)).toEqual({ hours: 1, minutes: 0 });
    expect(approxDuration(86_400)).toEqual({ hours: 24, minutes: 0 });
    const huge = approxDuration(1e9);
    expect(huge).not.toBeNull();
    expect(huge && Number.isFinite(huge.hours)).toBe(true);
  });

  it("parseDuration: puste, znaki specjalne, ujemne, wykładnik", () => {
    for (const bad of ["", "   ", ":", "::", "1::2", "-5", "-1:00", "NaN", "Infinity", "1e3", "1:2:3:4", "abc", "1:", ":30", "0x10", "1,5"]) {
      expect(parseDuration(bad), bad).toBeNull();
    }
    expect(parseDuration("0")).toBe(0);
    expect(parseDuration(" 4:30 ")).toBe(270);
    expect(parseDuration("1:00:00")).toBe(3600);
    expect(parseDuration("99999999999999999999")).not.toBeNaN();
  });

  // #564 — nieskończone wejście daje null
  it("fitnessIndex: nieskończone wejście → null", () => {
    expect(fitnessIndex(Infinity, 100)).toBeNull();
    expect(fitnessIndex(10, Infinity)).toBeNull();
    expect(timeForFitnessIndex(Infinity, 10)).toBeNull();
    expect(timeForFitnessIndex(50, Infinity)).toBeNull();
  });

  it("fitnessIndex / timeForFitnessIndex: poza zakresem null, nie NaN", () => {
    const pairs: [number, number][] = [[0, 100], [10, 0], [-10, 100], [10, -100], [NaN, 100], [10, NaN]];
    for (const [d, t] of pairs) {
      const r = fitnessIndex(d, t);
      expect(r === null || Number.isFinite(r), `${d},${t}`).toBe(true);
    }
    expect(fitnessIndex(0, 100)).toBeNull();
    expect(fitnessIndex(10, 0)).toBeNull();
    expect(fitnessIndex(-1, 100)).toBeNull();
    expect(timeForFitnessIndex(0, 10)).toBeNull();
    expect(timeForFitnessIndex(-5, 10)).toBeNull();
    expect(timeForFitnessIndex(50, 0)).toBeNull();
    expect(timeForFitnessIndex(NaN, 10)).toBeNull();
    expect(timeForFitnessIndex(1e9, 10)).toBeNull();
    const tiny = timeForFitnessIndex(1e-9, 10);
    expect(tiny === null || Number.isFinite(tiny)).toBe(true);
  });
});

describe("calculators — wejście i wartości graniczne", () => {
  it("parseDecimal: puste, wykładnik, ujemne, nieskończoność", () => {
    for (const bad of ["", "  ", ",", ".", "-1", "1e3", "NaN", "Infinity", "1,2,3", "1..2", "abc", "1 2a"]) {
      expect(parseDecimal(bad), bad).toBeNull();
    }
    expect(parseDecimal("0")).toBe(0);
    expect(parseDecimal("21,1")).toBe(21.1);
    expect(parseDecimal(".5")).toBe(0.5);
    expect(parseDecimal("1".repeat(400))).toBeNull();
  });

  it("parseClock: zero i niepoprawne → null, „:60” odrzucone", () => {
    for (const bad of ["", " ", "0", "0:00", "0:00:00", "4:60", "1:60:00", "1:00:60", "-5", "1:2:3:4", "abc", ":", "4:5", "NaN", "Infinity"]) {
      expect(parseClock(bad), bad).toBeNull();
    }
    expect(parseClock("4:30")).toBe(270);
    expect(parseClock("1:45:00")).toBe(6300);
    expect(parseClock("50")).toBe(3000);
    expect(parseClock("4,5")).toBe(270);
    expect(parseClock("4:30,5")).toBe(270.5);
  });

  it("parseTimeOfDay: granice doby", () => {
    expect(parseTimeOfDay("0:00")).toBe(0);
    expect(parseTimeOfDay("00.00")).toBe(0);
    expect(parseTimeOfDay("23:59")).toBe(86_340);
    for (const bad of ["24:00", "23:60", "", "8", "8:5", "-1:00", "ab:cd", "8:30:00"]) {
      expect(parseTimeOfDay(bad), bad).toBeNull();
    }
  });

  it("clockAfter: północ, ujemny upływ, wielokrotność doby", () => {
    expect(clockAfter(0, 0)).toBe("00:00:00");
    expect(clockAfter(86_399, 1)).toBe("00:00:00");
    expect(clockAfter(23 * 3600, 2 * 3600)).toBe("01:00:00");
    expect(clockAfter(3600, -7200)).toBe("23:00:00");
    expect(clockAfter(0, -1)).toBe("23:59:59");
    expect(clockAfter(0, 86_400 * 3 + 0.4)).toBe("00:00:00");
    expect(clockAfter(0, 59.5)).toBe("00:01:00");
    expect(clockAfter(8 * 3600, 3 * 86_400)).toBe("08:00:00");
  });

  it("formatDecimal / formatDistance: NaN, Infinity, -0", () => {
    expect(formatDecimal(NaN)).toBe("–");
    expect(formatDecimal(Infinity)).toBe("–");
    expect(formatDecimal(-Infinity)).toBe("–");
    expect(formatDecimal(-0.04)).toBe("0,0");
    expect(formatDecimal(0)).toBe("0,0");
    expect(formatDistance(5)).toBe("5");
    expect(formatDistance(21.1)).toBe("21,1");
    expect(formatDistance(0)).toBe("0");
    expect(formatDistance(NaN)).toBe("–");
  });

  it("speedKmh / paceFromSpeedKmh: zero, ujemne, NaN, Infinity", () => {
    for (const v of [0, -1, NaN, Infinity, -Infinity]) {
      expect(speedKmh(v), String(v)).toBeNull();
      expect(paceFromSpeedKmh(v), String(v)).toBeNull();
    }
    expect(speedKmh(360)).toBe(10);
    expect(paceFromSpeedKmh(10)).toBe(360);
  });

  it("convertDistance: wartości niepoprawne → null", () => {
    for (const v of [0, -1, NaN, Infinity]) expect(convertDistance(v, "km")).toBeNull();
    expect(convertDistance(1.609344, "km")).toBeCloseTo(1.0, 9);
  });

  it("solvePaceTimeDistance: brak/zero/ujemne/NaN/Infinity → null, ogromne liczby skończone", () => {
    for (const solveFor of ["pace", "time", "distance"] as const) {
      expect(solvePaceTimeDistance({ solveFor })).toBeNull();
      for (const bad of [0, -1, NaN, Infinity, null]) {
        expect(solvePaceTimeDistance({ solveFor, distanceKm: bad, timeSeconds: bad, paceSecPerKm: bad })).toBeNull();
      }
    }
    const r = solvePaceTimeDistance({ solveFor: "time", distanceKm: 1e9, paceSecPerKm: 1e9 });
    expect(r && Number.isFinite(r.timeSeconds)).toBe(true);
  });

  it("evenSplits: puste wejście, zero, NaN, limit wierszy", () => {
    expect(evenSplits(0, 100, 1)).toEqual([]);
    expect(evenSplits(10, 0, 1)).toEqual([]);
    expect(evenSplits(10, 100, 0)).toEqual([]);
    expect(evenSplits(-10, 100, 1)).toEqual([]);
    expect(evenSplits(NaN, 100, 1)).toEqual([]);
    expect(evenSplits(10, NaN, 1)).toEqual([]);
    expect(evenSplits(Infinity, 100, 1)).toEqual([]);
    expect(evenSplits(10, 100, Infinity)).toEqual([]);
    expect(evenSplits(10, 100, 50)).toHaveLength(1);
    expect(evenSplits(1e6, 100, 1)).toEqual([]);
    const s = evenSplits(21.0975, 6300, 5);
    expect(s).toHaveLength(5);
    expect(s.at(-1)?.distanceKm).toBe(21.0975);
  });

  it("speedPaceTable: złe granice → pusta tablica", () => {
    expect(speedPaceTable(0, 100, 15)).toEqual([]);
    expect(speedPaceTable(-5, 100, 15)).toEqual([]);
    expect(speedPaceTable(300, 200, 15)).toEqual([]);
    expect(speedPaceTable(300, 400, 0)).toEqual([]);
    expect(speedPaceTable(NaN, 400, 15)).toEqual([]);
    expect(speedPaceTable(300, 400, NaN)).toEqual([]);
    expect(speedPaceTable(1, 1e9, 1)).toEqual([]);
    expect(speedPaceTable(300, 300, 15)).toHaveLength(1);
  });
});
