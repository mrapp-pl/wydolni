import { describe, expect, it } from "vitest";
import { isPlausibleActivityTime } from "./activity-model";
import { DAYLIGHT_CITIES, DEFAULT_DAYLIGHT_CITY, daylightCityById } from "./daylight";

describe("isPlausibleActivityTime (#285)", () => {
  it("accepts only 2000-01-01 (inclusive) to 2100-01-01 (exclusive)", () => {
    expect(isPlausibleActivityTime(Date.UTC(1999, 11, 31, 23, 59, 59))).toBe(false);
    expect(isPlausibleActivityTime(Date.UTC(2000, 0, 1))).toBe(true);
    expect(isPlausibleActivityTime(Date.UTC(2099, 11, 31, 23, 59, 59))).toBe(true);
    expect(isPlausibleActivityTime(Date.UTC(2100, 0, 1))).toBe(false);
  });

  it("rejects the Unix epoch and non-finite values", () => {
    expect(isPlausibleActivityTime(0)).toBe(false);
    expect(isPlausibleActivityTime(Number.NaN)).toBe(false);
    expect(isPlausibleActivityTime(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isPlausibleActivityTime(Number.NEGATIVE_INFINITY)).toBe(false);
  });
});

describe("daylightCityById (#285)", () => {
  it("finds a city by id and returns undefined for unknown or empty ids", () => {
    expect(daylightCityById("warszawa")?.id).toBe("warszawa");
    expect(daylightCityById("atlantyda")).toBeUndefined();
    expect(daylightCityById("")).toBeUndefined();
  });

  it("has unique ids and contains the default city", () => {
    const ids = DAYLIGHT_CITIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(DEFAULT_DAYLIGHT_CITY);
  });
});
