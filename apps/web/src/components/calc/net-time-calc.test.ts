import { describe, expect, it } from "vitest";
import { delaySeconds } from "./NetTimeCalc";

describe("delaySeconds", () => {
  it("0 i ułamki z przecinkiem są poprawne", () => {
    expect(delaySeconds("0")).toBe(0);
    expect(delaySeconds("45,5")).toBe(45.5);
  });
  it("puste, ujemne, tekst i ponad godzinę — null", () => {
    expect(delaySeconds("")).toBeNull();
    expect(delaySeconds("-3")).toBeNull();
    expect(delaySeconds("abc")).toBeNull();
    expect(delaySeconds("3601")).toBeNull();
  });
});
