import { describe, expect, it } from "vitest";
import type { AdaptDay } from "./plan-adapt";
import { suggestPlannedSession } from "./plan-match";

const day = (id: string, date: string, distanceKm: number, over: Partial<AdaptDay> = {}): AdaptDay => ({
  id,
  date,
  unit: null,
  distanceKm,
  durationS: 0,
  kind: "run",
  status: "planned",
  ...over,
});

describe("suggestPlannedSession", () => {
  it("picks the closest session when the day has two", () => {
    const plan = [day("a", "2026-12-07", 5), day("b", "2026-12-07", 10)];
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 9.6 }, plan)?.id).toBe("b");
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 5.4 }, plan)?.id).toBe("a");
  });

  it("returns null for a day without a planned session", () => {
    expect(suggestPlannedSession({ date: "2026-12-08", distanceKm: 8 }, [day("a", "2026-12-07", 8)])).toBeNull();
    expect(suggestPlannedSession({ date: "2026-12-08", distanceKm: 8 }, [])).toBeNull();
  });

  it("returns null when the distance is out of tolerance", () => {
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 20 }, [day("a", "2026-12-07", 10)])).toBeNull();
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 3 }, [day("a", "2026-12-07", 10)])).toBeNull();
  });

  it("allows a small absolute gap on short sessions", () => {
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 4.2 }, [day("a", "2026-12-07", 3.5)])?.id).toBe("a");
  });

  it("ignores finished, skipped, race and distance-less days", () => {
    const plan = [
      day("done", "2026-12-07", 8, { status: "done" }),
      day("skip", "2026-12-07", 8, { status: "skipped" }),
      day("race", "2026-12-07", 8, { kind: "race" }),
      day("time", "2026-12-07", 0, { durationS: 3000 }),
    ];
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 8 }, plan)).toBeNull();
  });

  it("ignores activities without distance", () => {
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 0 }, [day("a", "2026-12-07", 8)])).toBeNull();
  });

  it("breaks ties deterministically", () => {
    const plan = [day("b", "2026-12-07", 9), day("a", "2026-12-07", 11)];
    expect(suggestPlannedSession({ date: "2026-12-07", distanceKm: 10 }, plan)?.id).toBe("a");
  });
});
