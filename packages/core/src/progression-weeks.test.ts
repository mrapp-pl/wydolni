import { describe, expect, it } from "vitest";
import { parseProgressionWeeks as parseWeeks, progressionRange, progressionWeekKm as weekKm } from "./rules";

describe("weekKm", () => {
  it("przyjmuje 0 i przecinek", () => {
    expect(weekKm("0")).toBe(0);
    expect(weekKm("12,5")).toBe(12.5);
  });
  it("odrzuca puste, ujemne, tekst i absurdalnie duże", () => {
    expect(weekKm("")).toBeNull();
    expect(weekKm("-3")).toBeNull();
    expect(weekKm("abc")).toBeNull();
    expect(weekKm("501")).toBeNull();
  });
});

describe("parseWeeks", () => {
  it("pomija puste pola z przodu", () => {
    expect(parseWeeks(["", "", "20", "22"])).toEqual([20, 22]);
  });
  it("puste pole po wpisanym = brak wyniku", () => {
    expect(parseWeeks(["20", "", "22", "24"])).toBeNull();
    expect(parseWeeks(["20", "22", "24", ""])).toBeNull();
  });
  it("same puste = null", () => {
    expect(parseWeeks(["", "", "", ""])).toBeNull();
  });
  it("zachowuje zera (przerwa)", () => {
    expect(parseWeeks(["20", "0", "0", "0"])).toEqual([20, 0, 0, 0]);
  });
});

describe("weeks 30, 32, 35, 38 (used by web and mobile)", () => {
  it("suggest an easier week after three increases in a row", () => {
    const r = progressionRange(parseWeeks(["30", "32", "35", "38"])!)!;
    expect(r.maxKm).toBeLessThan(38);
  });
});
