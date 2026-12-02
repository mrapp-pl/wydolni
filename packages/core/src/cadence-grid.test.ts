import { describe, expect, it } from "vitest";
import { CADENCE_GRID_PACES, CADENCE_GRID_SPM, cadenceStrideGrid } from "./cadence-grid";

describe("cadenceStrideGrid", () => {
  const grid = cadenceStrideGrid();
  const cell = (pace: number, spm: number) => grid.find((r) => r.paceSecPerKm === pace)!.strideCm[CADENCE_GRID_SPM.indexOf(spm)];

  it("covers 4:00–7:30 in 30 s steps and 150–190 spm", () => {
    expect(CADENCE_GRID_PACES[0]).toBe(240);
    expect(CADENCE_GRID_PACES.at(-1)).toBe(450);
    expect(grid).toHaveLength(8);
    for (const r of grid) expect(r.strideCm).toHaveLength(5);
  });

  it("matches hand-computed values", () => {
    expect(cell(300, 170)).toBe(118); // 200 m/min ÷ 170
    expect(cell(300, 180)).toBe(111);
    expect(cell(240, 190)).toBe(132); // 250 m/min ÷ 190
    expect(cell(450, 150)).toBe(89); // 133.33 m/min ÷ 150
  });

  it("stride grows with faster pace and shrinks with higher cadence", () => {
    for (const r of grid) for (let i = 1; i < r.strideCm.length; i++) expect(r.strideCm[i]!).toBeLessThanOrEqual(r.strideCm[i - 1]!);
    for (let i = 1; i < grid.length; i++) for (let j = 0; j < 5; j++) expect(grid[i]!.strideCm[j]!).toBeLessThan(grid[i - 1]!.strideCm[j]!);
  });

  it("returns an empty grid for invalid input", () => {
    expect(cadenceStrideGrid([0])).toEqual([]);
    expect(cadenceStrideGrid([300], [NaN])).toEqual([]);
  });
});
