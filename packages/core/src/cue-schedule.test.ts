import { describe, expect, it } from "vitest";
import { cuesAfter } from "./cue-schedule";
import { RUN_WALK_STAGES, runWalkTimeline } from "./run-walk";
import { intervalTemplateById, intervalTimeline } from "./interval-timeline";

const tl = {
  totalS: 30,
  segments: [
    { phase: "a", rep: 0, startS: 0, endS: 10 },
    { phase: "b", rep: 1, startS: 10, endS: 20 },
    { phase: "c", rep: 2, startS: 20, endS: 30 },
  ],
};

describe("cuesAfter", () => {
  it("from the start: one cue per later segment plus the end", () => {
    expect(cuesAfter(tl, 0).map((c) => [c.inS, c.phase, c.done])).toEqual([
      [10, "b", false],
      [20, "c", false],
      [30, null, true],
    ]);
  });

  it("after a pause mid-segment only the remaining cues, with offsets from now", () => {
    expect(cuesAfter(tl, 14).map((c) => c.inS)).toEqual([6, 16]);
  });

  it("a boundary already reached is not repeated", () => {
    expect(cuesAfter(tl, 10).map((c) => c.phase)).toEqual(["c", null]);
  });

  it("nothing after the end, and bad input counts as 0", () => {
    expect(cuesAfter(tl, 30)).toEqual([]);
    expect(cuesAfter(tl, 99)).toEqual([]);
    expect(cuesAfter(tl, Number.NaN)).toHaveLength(3);
    expect(cuesAfter(tl, -5)[0]?.inS).toBe(10);
  });

  it("empty timeline gives no cues", () => {
    expect(cuesAfter({ totalS: 0, segments: [] }, 0)).toEqual([]);
  });

  it("run/walk stage 1: cue count equals segments minus warm-up plus the end", () => {
    const timeline = runWalkTimeline(RUN_WALK_STAGES[0]!);
    const cues = cuesAfter(timeline, 0);
    expect(cues).toHaveLength(timeline.segments.length);
    expect(cues.at(-1)?.inS).toBe(timeline.totalS);
  });

  it("interval template keeps rep numbers", () => {
    const timeline = intervalTimeline(intervalTemplateById("6x3min").workout);
    const cues = cuesAfter(timeline, 0);
    expect(cues[0]?.phase).toBe(timeline.segments[1]?.phase);
    expect(cues.at(-1)?.done).toBe(true);
  });
});
