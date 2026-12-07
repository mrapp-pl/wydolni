import { describe, expect, it } from "vitest";
import { backfillDays } from "./backfill";

const today = "2026-12-07"; // Monday

describe("backfillDays", () => {
  it("returns nothing when nothing was ever logged", () => {
    expect(backfillDays({ loggedDays: [], trainedDays: [], today })).toEqual([]);
  });
  it("is empty when coverage is complete", () => {
    const logged = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
    expect(backfillDays({ loggedDays: logged, trainedDays: ["2026-12-03"], today })).toEqual([]);
  });
  it("excludes today and days before the first logged day", () => {
    // first logged 12-04: 12-01..12-03 are before it; today (12-07) is excluded even though unlogged
    expect(backfillDays({ loggedDays: ["2026-12-04"], trainedDays: [], today })).toEqual(["2026-12-06", "2026-12-05"]);
  });
  it("puts trained days first, then most recent, capped at 3", () => {
    const r = backfillDays({ loggedDays: ["2026-11-30"], trainedDays: ["2026-12-02", "2026-12-04"], today });
    expect(r).toEqual(["2026-12-04", "2026-12-02", "2026-12-06"]);
  });
  it("ignores days outside the 7-day window and crosses a month boundary", () => {
    const r = backfillDays({ loggedDays: ["2026-11-20"], trainedDays: ["2026-11-29"], today: "2026-12-02" });
    expect(r).toEqual(["2026-11-29", "2026-12-01", "2026-11-30"]);
  });
});
