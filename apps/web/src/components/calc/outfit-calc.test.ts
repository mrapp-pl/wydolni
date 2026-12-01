import { describe, expect, it } from "vitest";
import { rangeValue } from "./OutfitCalc";

describe("rangeValue", () => {
  it("puste i błędne to null", () => {
    expect(rangeValue("", -40, 45)).toBeNull();
    expect(rangeValue("abc", -40, 45)).toBeNull();
    expect(rangeValue("46", -40, 45)).toBeNull();
    expect(rangeValue("-41", -40, 45)).toBeNull();
  });
  it("przyjmuje 0, ujemne, przecinek i granice", () => {
    expect(rangeValue("0", -40, 45)).toBe(0);
    expect(rangeValue("-3", -40, 45)).toBe(-3);
    expect(rangeValue("-2,5", -40, 45)).toBe(-2.5);
    expect(rangeValue("45", -40, 45)).toBe(45);
    expect(rangeValue("−40", -40, 45)).toBe(-40);
  });
});
