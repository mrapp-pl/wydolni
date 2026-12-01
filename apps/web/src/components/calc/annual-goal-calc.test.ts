import { describe, expect, it } from "vitest";
import { doneValue, goalValue, runsValue, teamValue } from "./AnnualGoalCalc";

describe("goalValue", () => {
  it("przyjmuje liczby dodatnie z przecinkiem", () => {
    expect(goalValue("1000")).toBe(1000);
    expect(goalValue("850,5")).toBe(850.5);
  });
  it("odrzuca 0, puste, tekst i absurdalnie duże", () => {
    expect(goalValue("0")).toBeNull();
    expect(goalValue("")).toBeNull();
    expect(goalValue("abc")).toBeNull();
    expect(goalValue("100001")).toBeNull();
  });
});

describe("doneValue", () => {
  it("puste = 0, zero dozwolone, błędne = null", () => {
    expect(doneValue("")).toBe(0);
    expect(doneValue("0")).toBe(0);
    expect(doneValue("120,5")).toBe(120.5);
    expect(doneValue("-1")).toBeNull();
  });
});

describe("runsValue", () => {
  it("puste = 3, zakres 1–14", () => {
    expect(runsValue("")).toBe(3);
    expect(runsValue("5")).toBe(5);
    expect(runsValue("0")).toBeNull();
    expect(runsValue("15")).toBeNull();
    expect(runsValue("2,5")).toBeNull();
  });
});

describe("teamValue", () => {
  it("puste = 1, zakres 1–1000, reszta błąd", () => {
    expect(teamValue("")).toBe(1);
    expect(teamValue("12")).toBe(12);
    expect(teamValue("0")).toBeNull();
    expect(teamValue("1001")).toBeNull();
    expect(teamValue("2,5")).toBeNull();
  });
});
