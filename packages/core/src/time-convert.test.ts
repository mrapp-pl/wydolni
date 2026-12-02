import { describe, expect, it } from "vitest";
import { parseClock } from "./calculators";
import { fromDecimalMinutes, parseTimeList, sumTimes, toDecimalMinutes } from "./time-convert";

describe("toDecimalMinutes", () => {
  it("converts 4:30 to 4.5 and rounds to two places", () => {
    expect(toDecimalMinutes(270)).toBe(4.5);
    expect(toDecimalMinutes(parseClock("4:20")!)).toBe(4.33);
    expect(toDecimalMinutes(parseClock("1:00:00")!)).toBe(60);
  });
  it("rejects zero, negative, non-finite and absurd values", () => {
    for (const bad of [0, -5, NaN, Infinity, 101 * 3600]) expect(toDecimalMinutes(bad)).toBeNull();
  });
});

describe("fromDecimalMinutes", () => {
  it("converts 4.5 to 270 s and never produces 4:60", () => {
    expect(fromDecimalMinutes(4.5)).toBe(270);
    expect(fromDecimalMinutes(4.999)).toBe(300);
    expect(fromDecimalMinutes(0.5)).toBe(30);
  });
  it("rejects zero, negative and non-finite values", () => {
    for (const bad of [0, -1, NaN, -Infinity, 1e9]) expect(fromDecimalMinutes(bad)).toBeNull();
  });
});

describe("sumTimes and parseTimeList", () => {
  it("adds split times", () => {
    expect(sumTimes(parseTimeList("25:10 24:50;25:30")!)).toBe(25 * 60 + 10 + 24 * 60 + 50 + 25 * 60 + 30);
    expect(sumTimes([3599, 1])).toBe(3600);
  });
  it("rejects '4:60', empty text, junk and non-finite items", () => {
    expect(parseTimeList("4:60")).toBeNull();
    expect(parseTimeList("25:10 abc")).toBeNull();
    expect(parseTimeList("   ")).toBeNull();
    expect(sumTimes([])).toBeNull();
    expect(sumTimes([60, NaN])).toBeNull();
    expect(sumTimes([60, -1])).toBeNull();
  });
  it("accepts a decimal comma as minutes", () => {
    expect(parseTimeList("4,5")).toEqual([270]);
  });
});

describe("round trip used by the mobile calculator", () => {
  it("1:30 gives 1.5 and 1.5 gives 1:30", () => {
    expect(toDecimalMinutes(parseClock("1:30")!)).toBe(1.5);
    expect(fromDecimalMinutes(1.5)).toBe(90);
  });
});
