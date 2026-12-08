import { describe, expect, it } from "vitest";
import { detectDelimiter, norm, parseDay, parseNumber, splitRows } from "./csv-util";

describe("norm", () => {
  it("lowercases, strips Polish diacritics, punctuation and BOM", () => {
    expect(norm("﻿Łączna Energia (kcal)")).toBe("laczna energia kcal");
    expect(norm("  Białko, g ")).toBe("bialko g");
  });
});

describe("detectDelimiter", () => {
  it("picks the most frequent delimiter in the header", () => {
    expect(detectDelimiter("a;b;c")).toBe(";");
    expect(detectDelimiter("a\tb\tc")).toBe("\t");
    expect(detectDelimiter("a,b,c")).toBe(",");
  });
  it("ignores delimiters inside quotes and defaults to comma", () => {
    expect(detectDelimiter('"a;b;c",d')).toBe(",");
    expect(detectDelimiter("single")).toBe(",");
  });
});

describe("splitRows", () => {
  it("handles quotes, escaped quotes, embedded newlines and CRLF", () => {
    const text = 'a,"b ""x"" c","line1\nline2"\r\n1,2,3\r\n';
    expect(splitRows(text, ",")).toEqual([
      ["a", 'b "x" c', "line1\nline2"],
      ["1", "2", "3"],
    ]);
  });
  it("keeps a last row without trailing newline and empty fields", () => {
    expect(splitRows("a;;c\n1;2;", ";")).toEqual([
      ["a", "", "c"],
      ["1", "2", ""],
    ]);
  });
  it("returns no rows for empty text", () => {
    expect(splitRows("", ",")).toEqual([]);
  });
});

describe("parseNumber", () => {
  it("accepts comma and dot decimals, spaces and unit suffixes", () => {
    expect(parseNumber("12,5")).toBe(12.5);
    expect(parseNumber(" 1 250 kcal")).toBe(1250);
    expect(parseNumber("30G")).toBe(30);
    expect(parseNumber("-3.2")).toBe(-3.2);
  });
  it("returns null for empty and NaN for invalid input", () => {
    expect(parseNumber("  ")).toBeNull();
    expect(parseNumber("abc")).toBeNaN();
    expect(parseNumber("1,2,3")).toBeNaN();
  });
});

describe("parseDay", () => {
  it("parses ISO, dotted and slashed European dates", () => {
    expect(parseDay("2026-03-07")).toBe("2026-03-07");
    expect(parseDay("2026-03-07T10:00:00")).toBe("2026-03-07");
    expect(parseDay("7.3.2026")).toBe("2026-03-07");
    expect(parseDay("07/03/2026")).toBe("2026-03-07");
  });
  it("rejects impossible or unsupported dates", () => {
    expect(parseDay("31.02.2026")).toBeNull();
    expect(parseDay("2026/03/07")).toBeNull();
    expect(parseDay("yesterday")).toBeNull();
  });
});
