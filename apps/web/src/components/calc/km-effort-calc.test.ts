import { describe, expect, it } from "vitest";
import { gainMeters } from "./KmEffortCalc";

describe("gainMeters", () => {
  it("0 i wartości dodatnie są poprawne", () => {
    expect(gainMeters("0")).toBe(0);
    expect(gainMeters("2500")).toBe(2500);
    expect(gainMeters("1 250,5")).toBe(1250.5);
  });
  it("puste, ujemne i absurdalne to null", () => {
    expect(gainMeters("")).toBeNull();
    expect(gainMeters("-5")).toBeNull();
    expect(gainMeters("20001")).toBeNull();
    expect(gainMeters("abc")).toBeNull();
  });
});
