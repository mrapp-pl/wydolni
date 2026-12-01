import { describe, expect, it } from "vitest";
import { checkNumber, dayLabel, fmt, fmtSigned, parseFieldNumber, toField } from "./format";

const nbsp = /\s/g;
const plain = (s: string) => s.replace(nbsp, " ");

describe("fmt", () => {
  it("używa polskiego przecinka i domyślnie jednego miejsca", () => {
    expect(fmt(21.14)).toBe("21,1");
    expect(fmt(3)).toBe("3");
  });
  it("respektuje liczbę miejsc i nie zwraca „4,60” zamiast „4,6”", () => {
    expect(fmt(4.6, 2)).toBe("4,6");
    expect(fmt(1.2345, 2)).toBe("1,23");
    expect(fmt(2.5, 0)).toMatch(/^[23]$/);
  });
  it("grupuje tysiące twardą spacją", () => {
    expect(plain(fmt(12345, 0))).toBe("12 345");
  });
});

describe("fmtSigned", () => {
  it("dodaje plus, minus (U+2212) i nic dla zera", () => {
    expect(fmtSigned(1.2)).toBe("+1,2");
    expect(fmtSigned(-0.8)).toBe("−0,8");
    expect(fmtSigned(0)).toBe("0");
  });
});

describe("parseFieldNumber", () => {
  it("rozumie przecinek, kropkę i spacje", () => {
    expect(parseFieldNumber("21,1")).toBe(21.1);
    expect(parseFieldNumber(" 21.1 ")).toBe(21.1);
    expect(parseFieldNumber("1 200")).toBe(1200);
    expect(parseFieldNumber("-3,5")).toBe(-3.5);
  });
  it("pusty tekst → null, śmieci → NaN", () => {
    expect(parseFieldNumber("")).toBeNull();
    expect(parseFieldNumber("   ")).toBeNull();
    expect(parseFieldNumber("abc")).toBeNaN();
    expect(parseFieldNumber("1,2,3")).toBeNaN();
    expect(parseFieldNumber("5.")).toBeNaN();
  });
});

describe("checkNumber", () => {
  it("zwraca wartość w zakresie (włącznie z krańcami)", () => {
    expect(checkNumber("10", 10, 20)).toEqual({ value: 10, error: null });
    expect(checkNumber("20", 10, 20)).toEqual({ value: 20, error: null });
  });
  it("zgłasza błąd zakresu i błąd liczby", () => {
    expect(checkNumber("9,9", 10, 20)).toEqual({ value: null, error: "range" });
    expect(checkNumber("21", 10, 20)).toEqual({ value: null, error: "range" });
    expect(checkNumber("x", 10, 20)).toEqual({ value: null, error: "number" });
  });
  it("pusty jest błędem tylko, gdy pole wymagane", () => {
    expect(checkNumber("", 0, 1)).toEqual({ value: null, error: null });
    expect(checkNumber("", 0, 1, true)).toEqual({ value: null, error: "required" });
  });
});

describe("toField", () => {
  it("null i undefined dają puste pole, liczby — tekst bez spacji", () => {
    expect(toField(null)).toBe("");
    expect(toField(undefined)).toBe("");
    expect(toField(1234.5)).toBe("1234,5");
    expect(toField(7, 2)).toBe("7");
  });
});

describe("dayLabel", () => {
  it("formatuje datę dnia bez przesunięcia strefy", () => {
    expect(dayLabel("2026-11-02")).toBe("poniedziałek, 2 listopada 2026");
    expect(dayLabel("2026-01-01", { day: "numeric", month: "long" })).toBe("1 stycznia");
  });
});
