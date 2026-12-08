import { describe, expect, it } from "vitest";
import { parseSleepHours } from "./sleep-hours";

describe("parseSleepHours", () => {
  it.each([
    ["7,5", 7.5],
    ["7.5", 7.5],
    ["8", 8],
    ["7:30", 7.5],
    ["7h30", 7.5],
    ["7 h 30", 7.5],
    ["7 h 30 min", 7.5],
    ["7h", 7],
    ["450 min", 7.5],
    ["450min", 7.5],
    ["6:45", 6.75],
    ["  7:30  ", 7.5],
    ["24", 24],
    ["0", 0],
  ])("reads %s", (text, hours) => {
    expect(parseSleepHours(text)).toBeCloseTo(hours, 6);
  });

  it.each(["", "   ", "abc", "25:00", "7:75", "25", "-1", "7:", "h30", "1500 min", "7,5,5"])("rejects %j", (text) => {
    expect(parseSleepHours(text)).toBeNull();
  });
});
