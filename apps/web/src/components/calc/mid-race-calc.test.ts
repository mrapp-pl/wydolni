import { describe, expect, it } from "vitest";
import { atKmValue } from "./MidRaceCalc";

describe("atKmValue", () => {
  it("przyjmuje 0 i przecinek", () => {
    expect(atKmValue("0")).toBe(0);
    expect(atKmValue("10,5")).toBe(10.5);
  });
  it("odrzuca puste, ujemne i tekst", () => {
    expect(atKmValue("")).toBeNull();
    expect(atKmValue("-1")).toBeNull();
    expect(atKmValue("abc")).toBeNull();
  });
});
