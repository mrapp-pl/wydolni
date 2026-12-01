import { describe, expect, it } from "vitest";
import { kmToSteps, stepsToKm } from "./steps-distance";

describe("stepsToKm", () => {
  it("multiplies steps by step length", () => {
    expect(stepsToKm(10000, 0.75)).toBeCloseTo(7.5, 9);
    expect(stepsToKm(1000, 1)).toBe(1);
  });
  it("rejects out-of-range and non-finite input", () => {
    expect(stepsToKm(0, 0.75)).toBeNull();
    expect(stepsToKm(2_000_000, 0.75)).toBeNull();
    expect(stepsToKm(1000, 0.2)).toBeNull();
    expect(stepsToKm(1000, 3.1)).toBeNull();
    expect(stepsToKm(NaN, 0.75)).toBeNull();
    expect(stepsToKm(1000, Infinity)).toBeNull();
  });
  it("accepts the boundaries", () => {
    expect(stepsToKm(1, 0.3)).toBeCloseTo(0.0003, 9);
    expect(stepsToKm(1_000_000, 3)).toBe(3000);
  });
});

describe("kmToSteps", () => {
  it("divides distance by step length and rounds", () => {
    expect(kmToSteps(5, 0.75)).toBe(6667);
    expect(kmToSteps(1, 1)).toBe(1000);
  });
  it("rejects out-of-range input", () => {
    expect(kmToSteps(0, 0.75)).toBeNull();
    expect(kmToSteps(1001, 0.75)).toBeNull();
    expect(kmToSteps(5, 0)).toBeNull();
    expect(kmToSteps(NaN, 1)).toBeNull();
  });
  it("round-trips with stepsToKm", () => {
    const steps = kmToSteps(10, 0.8)!;
    expect(stepsToKm(steps, 0.8)).toBeCloseTo(10, 2);
  });
});
