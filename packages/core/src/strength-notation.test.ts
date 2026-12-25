import { describe, expect, it } from "vitest";
import {
  formatLoad, formatPrescription, formatRest, formatReps, formatTempo, parseLoad, parseReps, parseRest, parseRir,
  parseSets, parseTempo, restTimerSeconds,
} from "./strength-notation";

describe("parseReps", () => {
  it("parses the spreadsheet examples", () => {
    expect(parseReps("6").parsed).toEqual({ kind: "reps", first: 6, second: null, perSide: false });
    expect(parseReps("12").parsed).toEqual({ kind: "reps", first: 12, second: null, perSide: false });
    expect(parseReps("8+8").parsed).toEqual({ kind: "reps", first: 8, second: 8, perSide: true });
    expect(parseReps("12+12").parsed).toEqual({ kind: "reps", first: 12, second: 12, perSide: true });
    expect(parseReps("20m+20m").parsed).toEqual({ kind: "distance", first: 20, second: 20, perSide: true });
  });
  it("treats blank and dash as none, garbage as null, and keeps raw text", () => {
    expect(parseReps("").parsed).toEqual({ kind: "none" });
    expect(parseReps("-").parsed).toEqual({ kind: "none" });
    expect(parseReps("8+8m").parsed).toBeNull();
    expect(parseReps("abc")).toEqual({ raw: "abc", parsed: null });
    expect(parseReps("0").parsed).toBeNull();
  });
  it("formats", () => {
    expect(formatReps(" 8+8 ")).toBe("8+8");
    expect(formatReps("20m+20m")).toBe("20+20 m");
    expect(formatReps("kilka")).toBe("kilka");
  });
});

describe("parseSets / parseRir", () => {
  it("parses sets", () => {
    expect(parseSets("2").parsed).toEqual({ kind: "sets", count: 2 });
    expect(parseSets("").parsed).toEqual({ kind: "none" });
    expect(parseSets("0").parsed).toBeNull();
    expect(parseSets("2,5").parsed).toBeNull();
  });
  it("parses RIR case-insensitively", () => {
    expect(parseRir("rir1").parsed).toEqual({ kind: "rir", value: 1 });
    expect(parseRir("RIR 3").parsed).toEqual({ kind: "rir", value: 3 });
    expect(parseRir("rir0").parsed).toEqual({ kind: "rir", value: 0 });
    expect(parseRir("").parsed).toEqual({ kind: "none" });
    expect(parseRir("2")).toEqual({ raw: "2", parsed: { kind: "rir", value: 2 } });
    expect(parseRir("rir9").parsed).toBeNull();
    expect(parseRir("9").parsed).toBeNull();
    expect(parseRir("1-2").parsed).toBeNull();
  });
});

describe("parseTempo", () => {
  it("parses four digits", () => {
    expect(parseTempo("2011").parsed).toEqual({ kind: "tempo", eccentric: 2, bottom: 0, concentric: 1, top: 1 });
    expect(parseTempo("1120").parsed).toEqual({ kind: "tempo", eccentric: 1, bottom: 1, concentric: 2, top: 0 });
    expect(parseTempo("2111").parsed).not.toBeNull();
  });
  it("allows X and separators, none for dash", () => {
    expect(parseTempo("20X0").parsed).toEqual({ kind: "tempo", eccentric: 2, bottom: 0, concentric: "X", top: 0 });
    expect(formatTempo("2-0-1-1")).toBe("2011");
    expect(parseTempo("-").parsed).toEqual({ kind: "none" });
    expect(parseTempo("201").parsed).toBeNull();
  });
});

describe("parseRest", () => {
  it("parses the spreadsheet examples", () => {
    expect(parseRest("180s").parsed).toEqual({ kind: "rest", betweenSetsS: 180, betweenSidesS: null });
    expect(parseRest("240s").parsed).toEqual({ kind: "rest", betweenSetsS: 240, betweenSidesS: null });
    expect(parseRest("(30s)150s").parsed).toEqual({ kind: "rest", betweenSetsS: 150, betweenSidesS: 30 });
    expect(parseRest("(10s)120s").parsed).toEqual({ kind: "rest", betweenSetsS: 120, betweenSidesS: 10 });
    expect(parseRest("3min").parsed).toEqual({ kind: "rest", betweenSetsS: 180, betweenSidesS: null });
    expect(parseRest("1,5 min").parsed).toEqual({ kind: "rest", betweenSetsS: 90, betweenSidesS: null });
  });
  it("rejects garbage", () => {
    expect(parseRest("dużo").parsed).toBeNull();
    expect(parseRest("(30s").parsed).toBeNull();
    expect(parseRest("0s").parsed).toBeNull();
  });
  it("formats and feeds the timer", () => {
    expect(formatRest("(30s)150s")).toBe("przerwa 150 s (30 s między stronami)");
    expect(formatRest("180s")).toBe("przerwa 3 min");
    expect(restTimerSeconds("(30s)150s", true)).toBe(30);
    expect(restTimerSeconds("(30s)150s")).toBe(150);
    expect(restTimerSeconds("180s", true)).toBe(180);
    expect(restTimerSeconds("-")).toBeNull();
  });
});

describe("parseLoad", () => {
  it("parses the spreadsheet examples", () => {
    expect(parseLoad("30kg").parsed).toEqual({ kind: "kg", eachKg: 30, count: 1, totalKg: 30 });
    expect(parseLoad("2x8kg").parsed).toEqual({ kind: "kg", eachKg: 8, count: 2, totalKg: 16 });
    expect(parseLoad("2,5 kg").parsed).toEqual({ kind: "kg", eachKg: 2.5, count: 1, totalKg: 2.5 });
    expect(parseLoad("-").parsed).toEqual({ kind: "none" });
    expect(parseLoad("").parsed).toEqual({ kind: "none" });
    expect(parseLoad("MC").parsed).toEqual({ kind: "bodyweight" });
  });
  it("rejects garbage and formats", () => {
    expect(parseLoad("ciężko").parsed).toBeNull();
    expect(parseLoad("0kg").parsed).toBeNull();
    expect(formatLoad("2,5kg")).toBe("2,5 kg");
    expect(formatLoad("2x8kg")).toBe("2 × 8 kg");
  });
});

describe("formatPrescription", () => {
  it("matches the plan example", () => {
    expect(formatPrescription({ repsText: "8+8", sets: 3, rir: "rir2", tempo: "2011", restText: "(30s)150s" })).toBe(
      "3 × 8+8 · RIR 2 · 2011 · przerwa 150 s (30 s między stronami)",
    );
  });
  it("skips empty parts and keeps raw text of invalid ones", () => {
    expect(formatPrescription({ repsText: "12", sets: "2", rir: "", tempo: "-", restText: "" })).toBe("2 × 12");
    expect(formatPrescription({ repsText: "8", sets: 3, rir: "2" })).toBe("3 × 8 · RIR 2");
    expect(formatPrescription({ repsText: "do upadku", sets: 2, rir: "rir?" })).toBe("2 × do upadku · rir?");
    expect(formatPrescription({ repsText: "", sets: null })).toBe("");
  });
});
