import { describe, expect, it } from "vitest";
import { STEPS_TABLE_DISTANCES, STEPS_TABLE_STEP_M, STRIDE_TABLE_CADENCES, kmToSteps, stepsPerDistanceTable, stepsToKm, strideLengthTable, strideTableTsv } from "./steps-distance";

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

describe("strideLengthTable", () => {
  const rows = strideLengthTable();
  const at = (pace: string) => rows.find((r) => r.pace === pace)!;

  it("covers 4:00-7:30 every 15 s and 150-190 spm", () => {
    expect(rows).toHaveLength(15);
    expect(rows[0]?.pace).toBe("4:00");
    expect(rows.at(-1)?.pace).toBe("7:30");
    expect(STRIDE_TABLE_CADENCES).toEqual([150, 160, 170, 180, 190]);
    for (const r of rows) expect(r.strideCm).toHaveLength(STRIDE_TABLE_CADENCES.length);
  });

  it("matches hand values: 5:00/km at 170 spm = 118 cm", () => {
    expect(at("5:00").strideCm[2]).toBe(118);
    expect(at("5:00").strideCm).toEqual([133, 125, 118, 111, 105]);
  });

  it("boundary corners: 4:00 at 190 spm = 132 cm, 7:30 at 150 spm = 89 cm", () => {
    expect(at("4:00").strideCm[4]).toBe(132);
    expect(at("7:30").strideCm[0]).toBe(89);
  });

  it("stride shrinks as cadence rises and as pace slows", () => {
    for (const r of rows) for (let i = 1; i < r.strideCm.length; i++) expect(r.strideCm[i]!).toBeLessThan(r.strideCm[i - 1]!);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.strideCm[0]!).toBeLessThan(rows[i - 1]!.strideCm[0]!);
  });

  it("TSV has a header and one line per pace", () => {
    const lines = strideTableTsv(["p", "150", "160", "170", "180", "190"]).split("\n");
    expect(lines).toHaveLength(16);
    expect(lines[5]).toBe("5:00\t133\t125\t118\t111\t105");
  });
});
