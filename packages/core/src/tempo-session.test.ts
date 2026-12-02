import { describe, expect, it } from "vitest";
import { tempoSession } from "./tempo-session";

describe("tempoSession", () => {
  it("tempo: 20 min at 5:00/km is one segment of 4 km", () => {
    const r = tempoSession({ mode: "tempo", mainMinutes: 20, paceSPerKm: 300 })!;
    expect(r.segments).toEqual([{ paceSPerKm: 300, seconds: 1200, km: 4 }]);
    expect(r.mainKm).toBe(4);
    expect(r.averagePaceSPerKm).toBe(300);
    expect(r.totalSeconds).toBe(1200);
  });

  it("tempo ignores segments and step", () => {
    const r = tempoSession({ mode: "tempo", mainMinutes: 20, paceSPerKm: 300, segments: 5, stepSPerKm: 10 })!;
    expect(r.segments).toHaveLength(1);
  });

  it("progressive: 4 x 10 min from 5:30 with a 10 s step", () => {
    const r = tempoSession({ mode: "progressive", mainMinutes: 40, paceSPerKm: 330, segments: 4, stepSPerKm: 10 })!;
    expect(r.segments.map((s) => s.paceSPerKm)).toEqual([330, 320, 310, 300]);
    expect(r.segments.map((s) => s.seconds)).toEqual([600, 600, 600, 600]);
    expect(r.mainKm).toBeCloseTo(600 / 330 + 600 / 320 + 600 / 310 + 600 / 300, 9);
    expect(r.averagePaceSPerKm).toBeCloseTo(2400 / r.mainKm, 9);
    expect(r.averagePaceSPerKm).toBeLessThan(330);
    expect(r.averagePaceSPerKm).toBeGreaterThan(300);
  });

  it("uneven split: the last segment takes the remaining seconds, the sum is exact", () => {
    const r = tempoSession({ mode: "progressive", mainMinutes: 10, paceSPerKm: 300, segments: 7, stepSPerKm: 2 })!;
    expect(r.segments.map((s) => s.seconds)).toEqual([85, 85, 85, 85, 85, 85, 90]);
    expect(r.segments.reduce((s, x) => s + x.seconds, 0)).toBe(600);
  });

  it("adds warm-up and cool-down to the total time only", () => {
    const r = tempoSession({ mode: "tempo", mainMinutes: 20, paceSPerKm: 300, warmupMinutes: 10, cooldownMinutes: 5 })!;
    expect(r.warmupSeconds).toBe(600);
    expect(r.cooldownSeconds).toBe(300);
    expect(r.totalSeconds).toBe(2100);
    expect(r.mainKm).toBe(4);
  });

  it("rejects out-of-range and non-finite input", () => {
    const ok = { mode: "progressive", mainMinutes: 30, paceSPerKm: 330, segments: 3, stepSPerKm: 10 } as const;
    expect(tempoSession(ok)).not.toBeNull();
    expect(tempoSession({ ...ok, mainMinutes: 4 })).toBeNull();
    expect(tempoSession({ ...ok, mainMinutes: 181 })).toBeNull();
    expect(tempoSession({ ...ok, paceSPerKm: 100 })).toBeNull();
    expect(tempoSession({ ...ok, paceSPerKm: NaN })).toBeNull();
    expect(tempoSession({ ...ok, segments: 1 })).toBeNull();
    expect(tempoSession({ ...ok, segments: 2.5 })).toBeNull();
    expect(tempoSession({ ...ok, segments: 11 })).toBeNull();
    expect(tempoSession({ ...ok, stepSPerKm: 0 })).toBeNull();
    expect(tempoSession({ ...ok, segments: undefined })).toBeNull();
    expect(tempoSession({ ...ok, warmupMinutes: -1 })).toBeNull();
    expect(tempoSession({ ...ok, cooldownMinutes: 91 })).toBeNull();
  });

  it("rejects a progression that would drop below 2:00/km, accepts exactly 2:00/km", () => {
    const base = { mode: "progressive", mainMinutes: 30, segments: 10, stepSPerKm: 10 } as const;
    expect(tempoSession({ ...base, paceSPerKm: 200 })).toBeNull();
    expect(tempoSession({ ...base, paceSPerKm: 209 })).toBeNull();
    expect(tempoSession({ ...base, paceSPerKm: 210 })!.segments.at(-1)!.paceSPerKm).toBe(120);
  });
});
