import { describe, expect, it } from "vitest";
import { signedGradeValue } from "./SlopePaceCalc";

describe("signedGradeValue", () => {
  it("pusty i błędny tekst to null", () => {
    expect(signedGradeValue("")).toBeNull();
    expect(signedGradeValue("abc")).toBeNull();
    expect(signedGradeValue("31")).toBeNull();
    expect(signedGradeValue("-31")).toBeNull();
  });
  it("ujemne, zero, przecinek i znak minus Unicode", () => {
    expect(signedGradeValue("-5")).toBe(-5);
    expect(signedGradeValue("−7,5")).toBe(-7.5);
    expect(signedGradeValue("0")).toBe(0);
    expect(signedGradeValue("-0")).toBe(0);
    expect(signedGradeValue("30")).toBe(30);
  });
});
