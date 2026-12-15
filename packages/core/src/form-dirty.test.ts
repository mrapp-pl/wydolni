import { describe, expect, it } from "vitest";
import { isFormDirty } from "./form-dirty";

describe("isFormDirty", () => {
  const initial = { date: "2026-12-08", distance: "", notes: "" };

  it("is false for untouched values", () => {
    expect(isFormDirty(initial, { ...initial })).toBe(false);
  });

  it("is true once a value differs", () => {
    expect(isFormDirty(initial, { ...initial, distance: "10" })).toBe(true);
    expect(isFormDirty(initial, { ...initial, date: "2026-12-07" })).toBe(true);
  });

  it("ignores surrounding whitespace, so spaces alone do not count as typing", () => {
    expect(isFormDirty(initial, { ...initial, notes: "   " })).toBe(false);
  });

  it("is false again when the user restores the starting value", () => {
    expect(isFormDirty(initial, { ...initial, distance: "" })).toBe(false);
  });

  it("treats a missing key as empty", () => {
    expect(isFormDirty({ a: "" }, {})).toBe(false);
    expect(isFormDirty({}, { a: "x" })).toBe(true);
  });
});
