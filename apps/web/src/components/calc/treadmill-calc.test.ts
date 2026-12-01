import { describe, expect, it } from "vitest";
import { gradeValue } from "./TreadmillCalc";

describe("gradeValue", () => {
  it("pusty tekst i błędy to null", () => {
    expect(gradeValue("")).toBeNull();
    expect(gradeValue("abc")).toBeNull();
    expect(gradeValue("-1")).toBeNull();
    expect(gradeValue("15,1")).toBeNull();
  });
  it("0 (płaska bieżnia) jest poprawne", () => {
    expect(gradeValue("0")).toBe(0);
  });
  it("przyjmuje przecinek i granicę 15", () => {
    expect(gradeValue("2,5")).toBe(2.5);
    expect(gradeValue("15")).toBe(15);
  });
});
