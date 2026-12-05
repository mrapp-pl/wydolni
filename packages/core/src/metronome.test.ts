import { describe, expect, it } from "vitest";
import { beatIntervalMs, metronomeBeatsToQueue, METRONOME_HIDDEN_HORIZON_S, METRONOME_LOOKAHEAD_S, clampMetronomeBpm, metronomeBpmFromDraft, metronomeBpmFromParam, metronomeTable, METRONOME_BPM } from "./metronome";

describe("beatIntervalMs", () => {
  it("covers the range ends and the default", () => {
    expect(beatIntervalMs(150)).toBe(400);
    expect(beatIntervalMs(200)).toBe(300);
    expect(beatIntervalMs(180)).toBeCloseTo(333.333, 3);
    expect(beatIntervalMs(170)).toBeCloseTo(352.941, 3);
  });
  it("is strictly decreasing across 150–200", () => {
    for (let b = 150; b < 200; b++) expect(beatIntervalMs(b + 1)!).toBeLessThan(beatIntervalMs(b)!);
  });
  it("rejects out-of-range and non-finite input", () => {
    for (const bad of [0, -170, 149.9, 200.1, Number.NaN, Infinity]) expect(beatIntervalMs(bad)).toBeNull();
  });
});

describe("clampMetronomeBpm", () => {
  it("rounds and clamps", () => {
    expect(clampMetronomeBpm(170.4)).toBe(170);
    expect(clampMetronomeBpm(10)).toBe(150);
    expect(clampMetronomeBpm(999)).toBe(200);
    expect(clampMetronomeBpm(Number.NaN)).toBe(METRONOME_BPM.default);
  });
});

describe("metronomeBpmFromParam", () => {
  it("accepts integers in range", () => {
    expect(metronomeBpmFromParam("150")).toBe(150);
    expect(metronomeBpmFromParam("200")).toBe(200);
    expect(metronomeBpmFromParam(" 176 ")).toBe(176);
  });
  it("falls back to the default for anything else", () => {
    for (const bad of [null, undefined, "", "abc", "149", "201", "170.5", "-170", "1e2", "0170"]) {
      expect(metronomeBpmFromParam(bad)).toBe(170);
    }
  });
});

describe("metronomeTable", () => {
  it("lists 150..200 in steps of 10 by default", () => {
    expect(metronomeTable().map((r) => r.bpm)).toEqual([150, 160, 170, 180, 190, 200]);
  });
  it("guards a bad step", () => {
    expect(metronomeTable(0).length).toBe(6);
    expect(metronomeTable(Number.NaN).length).toBe(6);
    expect(metronomeTable(1).length).toBe(51);
  });
});

describe("metronomeBpmFromDraft", () => {
  it("accepts only whole numbers inside the range", () => {
    expect(metronomeBpmFromDraft("160")).toBe(160);
    expect(metronomeBpmFromDraft(" 150 ")).toBe(150);
    expect(metronomeBpmFromDraft("200")).toBe(200);
  });
  it("returns null for partial, out-of-range or non-numeric text so typing is not interrupted", () => {
    for (const text of ["", "1", "16", "149", "201", "1600", "17.5", "abc", "-170"]) {
      expect(metronomeBpmFromDraft(text)).toBeNull();
    }
  });
});

describe("metronomeBeatsToQueue", () => {
  const interval = 60 / 170;

  it("queues only the beats inside the short horizon while visible", () => {
    const r = metronomeBeatsToQueue(10, 10, interval, METRONOME_LOOKAHEAD_S);
    expect(r.beats).toEqual([10]);
    expect(r.nextAt).toBeCloseTo(10 + interval, 9);
  });

  it("queues minutes of beats at once while hidden", () => {
    const r = metronomeBeatsToQueue(10, 10, interval, METRONOME_HIDDEN_HORIZON_S);
    expect(r.beats.length).toBe(Math.ceil(METRONOME_HIDDEN_HORIZON_S / interval));
    expect(r.beats[1]! - r.beats[0]!).toBeCloseTo(interval, 9);
    expect(r.nextAt).toBeGreaterThanOrEqual(10 + METRONOME_HIDDEN_HORIZON_S);
  });

  it("continues from nextAt without repeating or skipping a beat", () => {
    const a = metronomeBeatsToQueue(0, 0, interval, 1);
    const b = metronomeBeatsToQueue(a.nextAt, 1, interval, 1);
    const all = [...a.beats, ...b.beats];
    all.forEach((t, i) => expect(t).toBeCloseTo(i * interval, 9));
  });

  it("queues nothing when the next beat is beyond the horizon, or for an invalid interval", () => {
    expect(metronomeBeatsToQueue(5, 0, interval, 1)).toEqual({ beats: [], nextAt: 5 });
    expect(metronomeBeatsToQueue(0, 0, 0, 1).beats).toEqual([]);
    expect(metronomeBeatsToQueue(0, 0, Number.NaN, 1).beats).toEqual([]);
  });
});
