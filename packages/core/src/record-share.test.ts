import { describe, expect, it } from "vitest";
import { RECORD_SHARE_FIELDS, recordShareCard } from "./record-share";
import type { RecordActivity } from "./records";

const run = (id: string, over: Partial<RecordActivity> = {}): RecordActivity => ({
  id,
  local_date: "2026-11-20",
  started_at: "2026-11-20T07:00:00Z",
  sport: "run",
  distance_m: 10000,
  duration_s: 3000,
  source: "manual",
  ...over,
});

describe("recordShareCard", () => {
  const old = run("a", { duration_s: 3300, local_date: "2026-10-01" });
  const best = run("b");

  it("składa kartę z czasu i tempa przez helpery core", () => {
    expect(recordShareCard(best, [old, best])).toEqual({ distanceId: "10k", time: "50:00", pace: "5:00", date: "2026-11-20" });
  });

  it("nigdy „4:60” — zaokrągla do pełnych sekund przed rozbiciem", () => {
    const a = run("c", { duration_s: 2999.7 });
    expect(recordShareCard(a, [a])?.pace).toBe("5:00");
  });

  it("zwraca null, gdy to nie rekord", () => {
    expect(recordShareCard(old, [old, best])).toBeNull();
  });

  it("zwraca null dla aktywności ze Stravy, także gdy jest najszybsza", () => {
    const strava = run("s", { source: "strava", duration_s: 2000 });
    expect(recordShareCard(strava, [strava, old])).toBeNull();
  });

  it("zwraca null bez dystansu lub czasu", () => {
    expect(recordShareCard(run("x", { distance_m: null }), [])).toBeNull();
    expect(recordShareCard(run("y", { duration_s: null }), [])).toBeNull();
  });

  it("zawiera wyłącznie dozwolone pola", () => {
    const card = recordShareCard(best, [best])!;
    expect(Object.keys(card).sort()).toEqual([...RECORD_SHARE_FIELDS].sort());
  });
});
