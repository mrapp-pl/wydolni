import { describe, expect, it, vi } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import type { ActivityRow, ActivityStreamRow } from "./activities";
import { earlierStepTests } from "./step-tests";

const stepTest = syntheticSamples([3, 3.3, 3.6, 3.9, 4.2].flatMap((speed) => [{ durationS: 240, speed, hr: [150, 150] as [number, number] }, { durationS: 60, speed: 0 }]), { withDistance: true });
const easyRun = syntheticSamples([{ durationS: 1500, speed: 3 }], { withDistance: true });
const row = (id: string, day: string, extra: Partial<ActivityRow> = {}) => ({ id, source: "fit", sport: "run", local_date: day, started_at: `${day}T08:00:00.000Z`, distance_m: 4300, ...extra }) as ActivityRow;
const streams: Record<string, typeof stepTest> = { a: stepTest, b: stepTest, easy: easyRun, strava: stepTest, later: stepTest, long: stepTest, now: stepTest };

function repo(rows: ActivityRow[]) {
  const getStream = vi.fn(async (id: string) => {
    if (id === "broken") throw new Error("read failed");
    return { samples: streams[id] } as unknown as ActivityStreamRow;
  });
  return { list: async () => rows, getStream };
}

describe("earlierStepTests", () => {
  const now = row("now", "2026-11-20");
  it("finds only the runner's earlier tests of a similar distance, newest first", async () => {
    const r = repo([now, row("a", "2026-08-01"), row("b", "2026-10-01"), row("easy", "2026-09-01"), row("strava", "2026-09-02", { source: "strava" as never }), row("later", "2026-12-01"), row("long", "2026-09-03", { distance_m: 15000 }), row("broken", "2026-09-04")]);
    const found = await earlierStepTests(r, now);
    expect(found.map((x) => [x.id, x.localDate, x.test.steps.length])).toEqual([["b", "2026-10-01", 5], ["a", "2026-08-01", 5]]);
    expect(r.getStream.mock.calls.map(([id]) => id).sort()).toEqual(["a", "b", "broken", "easy"]);
  });
  it("opens at most 12 recordings; no distance → nothing to look for", async () => {
    const r = repo(Array.from({ length: 30 }, (_, i) => row(`e${i}`, "2026-09-01")));
    expect(await earlierStepTests(r, now)).toEqual([]);
    expect(r.getStream).toHaveBeenCalledTimes(12);
    expect(await earlierStepTests(r, { ...now, distance_m: null })).toEqual([]);
  });
});
