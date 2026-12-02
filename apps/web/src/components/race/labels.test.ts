import { describe, expect, it } from "vitest";
import { parseKmList } from "./labels";

describe("parseKmList", () => {
  it("returns [] for empty input and null for invalid input", () => {
    expect(parseKmList("")).toEqual([]);
    expect(parseKmList("   ")).toEqual([]);
    expect(parseKmList("abc")).toBeNull();
    expect(parseKmList("5, x")).toBeNull();
  });

  it("parses lists separated by comma+space, semicolons or spaces", () => {
    expect(parseKmList("5, 10, 15, 20")).toEqual([5, 10, 15, 20]);
    expect(parseKmList("5; 10;15")).toEqual([5, 10, 15]);
    expect(parseKmList("5 10 15")).toEqual([5, 10, 15]);
  });

  it("reads a single comma between digits as a decimal separator", () => {
    expect(parseKmList("7,5")).toEqual([7.5]);
    expect(parseKmList("7,5, 10")).toEqual([7.5, 10]);
    expect(parseKmList("7.5, 10")).toEqual([7.5, 10]);
  });

  it("still reads several commas without spaces as a list", () => {
    expect(parseKmList("5,10,15")).toEqual([5, 10, 15]);
  });

  it("dedupes, sorts and rejects out-of-range values", () => {
    expect(parseKmList("15, 5, 10, 5")).toEqual([5, 10, 15]);
    expect(parseKmList("0")).toBeNull();
    expect(parseKmList("-5")).toBeNull();
    expect(parseKmList("201")).toBeNull();
    expect(parseKmList("200")).toEqual([200]);
  });
});
