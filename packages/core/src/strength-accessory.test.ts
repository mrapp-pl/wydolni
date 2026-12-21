import { describe, expect, it } from "vitest";
import { formatAccessoryLine, isAccessoryLabel, parseAccessoryLine } from "./strength-accessory";

describe("parseAccessoryLine", () => {
  it("reads sets, reps and a trailing note", () => {
    expect(parseAccessoryLine("clamshells 3x12 na stronę")).toEqual({ exercise: "clamshells", sets: 3, repsText: "12", note: "na stronę" });
  });
  it("reads a duration in seconds", () => {
    expect(parseAccessoryLine('deska 2x 80"')).toEqual({ exercise: "deska", sets: 2, repsText: '80"', note: "" });
    expect(parseAccessoryLine("deska 2 x 45s")).toEqual({ exercise: "deska", sets: 2, repsText: "45s", note: "" });
  });
  it("accepts per-side reps and the × sign", () => {
    expect(parseAccessoryLine("bird dog 2×8+8")).toEqual({ exercise: "bird dog", sets: 2, repsText: "8+8", note: "" });
  });
  it("keeps a line without NxM whole and ignores blanks", () => {
    expect(parseAccessoryLine("rolowanie łydek")).toEqual({ exercise: "rolowanie łydek", sets: null, repsText: "", note: "" });
    expect(parseAccessoryLine("   ")).toBeNull();
  });
  it("does not split digits that are part of the name", () => {
    expect(parseAccessoryLine("3x12")).toEqual({ exercise: "3x12", sets: null, repsText: "", note: "" });
  });
});

describe("formatAccessoryLine", () => {
  it("joins the parts", () => {
    expect(formatAccessoryLine({ exercise: "clamshells", sets: 3, repsText: "12", note: "na stronę" })).toBe("clamshells · 3 × 12 · na stronę");
    expect(formatAccessoryLine({ exercise: "rolowanie", sets: null, repsText: "", note: "" })).toBe("rolowanie");
  });
});

describe("isAccessoryLabel", () => {
  it("matches the reserved label only", () => {
    expect(isAccessoryLabel("akc")).toBe(true);
    expect(isAccessoryLabel("A")).toBe(false);
  });
});
