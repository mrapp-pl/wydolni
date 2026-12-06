import { describe, expect, it } from "vitest";
import { dataFreshness } from "./data-freshness";

const T = 1_700_000_000_000;

describe("dataFreshness", () => {
  it("is 'now' under a minute and for a clock set back", () => {
    expect(dataFreshness(T, T + 59_999)).toEqual({ kind: "now" });
    expect(dataFreshness(T, T - 5_000)).toEqual({ kind: "now" });
  });
  it("counts whole minutes up to an hour", () => {
    expect(dataFreshness(T, T + 60_000)).toEqual({ kind: "minutes", count: 1 });
    expect(dataFreshness(T, T + 59 * 60_000 + 59_000)).toEqual({ kind: "minutes", count: 59 });
  });
  it("counts whole hours up to a day, then 'earlier'", () => {
    expect(dataFreshness(T, T + 3_600_000)).toEqual({ kind: "hours", count: 1 });
    expect(dataFreshness(T, T + 23.9 * 3_600_000)).toEqual({ kind: "hours", count: 23 });
    expect(dataFreshness(T, T + 24 * 3_600_000)).toEqual({ kind: "earlier" });
  });
  it("treats non-finite input as 'earlier'", () => {
    expect(dataFreshness(Number.NaN, T)).toEqual({ kind: "earlier" });
  });
});
