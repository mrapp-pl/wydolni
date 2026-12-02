import { describe, expect, it } from "vitest";
import { STEPS_TABLE_DISTANCES, STEPS_TABLE_STEP_M, kmToSteps, stepsPerDistanceTable, stepsToKm } from "./steps-distance";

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

describe("stepsPerDistanceTable", () => {
  it("marathon at 1.0 m is 42 195 steps, 5 km at 1.0 m is 5000", () => {
    const row = stepsPerDistanceTable().find((r) => r.stepM === 1.0)!;
    const idx = (id: string) => STEPS_TABLE_DISTANCES.findIndex((d) => d.id === id);
    expect(row.steps[idx("marathon")]).toBe(42195);
    expect(row.steps[idx("5k")]).toBe(5000);
    expect(row.steps[idx("hm")]).toBe(21098);
  });
  it("has a finite positive value in every cell and fewer steps for longer strides", () => {
    const rows = stepsPerDistanceTable();
    expect(rows).toHaveLength(STEPS_TABLE_STEP_M.length);
    for (const r of rows) for (const v of r.steps) expect(v).toBeGreaterThan(0);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.steps[0]!).toBeLessThan(rows[i - 1]!.steps[0]!);
  });
});
