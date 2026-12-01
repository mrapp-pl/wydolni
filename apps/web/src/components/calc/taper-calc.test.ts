import { describe, expect, it } from "vitest";
import { taperPlan } from "@wydolni/core/taper";
import { peakValue } from "./TaperCalc";

describe("peakValue", () => {
  it("przyjmuje 1–300 z przecinkiem", () => {
    expect(peakValue("50")).toBe(50);
    expect(peakValue("42,5")).toBe(42.5);
  });
  it("odrzuca puste, 0, tekst i zbyt duże", () => {
    expect(peakValue("")).toBeNull();
    expect(peakValue("0")).toBeNull();
    expect(peakValue("abc")).toBeNull();
    expect(peakValue("301")).toBeNull();
  });
});

describe("taper dla kalkulatora", () => {
  it("3 tygodnie od szczytu 50 km: 40, 30, 20", () => {
    expect(taperPlan(50, 3, "B").weeks.map((w) => w.km)).toEqual([40, 30, 20]);
  });
  it("1 tydzień: tylko tydzień startu (40%)", () => {
    const w = taperPlan(50, 1, "B").weeks;
    expect(w).toHaveLength(1);
    expect(w[0]!.weeksBeforeRace).toBe(0);
  });
});
