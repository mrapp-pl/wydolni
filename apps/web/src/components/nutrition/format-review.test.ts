import { describe, expect, it } from "vitest";
import { checkNumber, parseFieldNumber } from "./format";

// Przegląd #1066: parseFieldNumber/checkNumber — formaty, które użytkownik realnie wpisuje.
describe("parseFieldNumber (przegląd #1066)", () => {
  it("zero i ujemne zero", () => {
    expect(parseFieldNumber("0")).toBe(0);
    expect(parseFieldNumber("0,0")).toBe(0);
    expect(parseFieldNumber("-0")).toBe(-0);
  });
  it("wiele spacji i twarda spacja jako separator tysięcy", () => {
    expect(parseFieldNumber("1 234,5")).toBe(1234.5);
    expect(parseFieldNumber("1 234")).toBe(1234);
    expect(parseFieldNumber("  7  ")).toBe(7);
  });
  it("odrzuca plus, notację naukową, hex, Infinity i końcowe jednostki → NaN", () => {
    for (const bad of ["+5", "1e3", "0x10", "Infinity", "NaN", "5kg", "5 kg", "--5", "-", ".5", ",5", "5,", "1.2.3", "1,2.3"]) {
      expect(parseFieldNumber(bad), bad).toBeNaN();
    }
  });
  it("tylko pierwszy przecinek jest zamieniany: „1,2,3” to nie liczba", () => {
    expect(parseFieldNumber("1,2,3")).toBeNaN();
  });
  it("bardzo długie liczby nie rzucają wyjątku", () => {
    expect(Number.isFinite(parseFieldNumber("9".repeat(30))!)).toBe(true);
  });
});

describe("checkNumber (przegląd #1066)", () => {
  it("ujemne w zakresie ujemnym, NaN → błąd liczby, zakres odwrócony nigdy nie przepuszcza", () => {
    expect(checkNumber("-5", -10, 0)).toEqual({ value: -5, error: null });
    expect(checkNumber("-11", -10, 0)).toEqual({ value: null, error: "range" });
    expect(checkNumber("5", 10, 0)).toEqual({ value: null, error: "range" });
  });
  it("wymagane + śmieci → „number”, nie „required”", () => {
    expect(checkNumber("abc", 0, 10, true)).toEqual({ value: null, error: "number" });
    expect(checkNumber("   ", 0, 10, true)).toEqual({ value: null, error: "required" });
  });
  it("przecinek dziesiętny i kraniec zakresu", () => {
    expect(checkNumber("10,0", 10, 20)).toEqual({ value: 10, error: null });
    expect(checkNumber("20,01", 10, 20)).toEqual({ value: null, error: "range" });
  });
});
