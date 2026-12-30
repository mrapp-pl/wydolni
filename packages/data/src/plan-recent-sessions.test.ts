import { describe, expect, it } from "vitest";
import { createActivitiesRepo } from "./activities";
import { memoryStore } from "./index";
import { createPlanRepo } from "./plan";

describe("recentSessions (#2187)", () => {
  it("returns only the asked days and says when the start time was not typed", async () => {
    const store = memoryStore();
    const journal = createActivitiesRepo(store);
    await journal.addManual({ started_at: "2026-12-01T17:00:00.000Z", local_date: "2026-12-01", duration_s: 3600, rpe: 8 });
    await journal.addManual({ started_at: "2026-12-08T17:00:00.000Z", local_date: "2026-12-08", duration_s: 3600, rpe: 8 });
    await journal.addManual({ started_at: "2026-12-09T11:00:00.000Z", local_date: "2026-12-09", duration_s: 3600, rpe: 8 }); // 12:00 in Warsaw
    const rows = await createPlanRepo(store).recentSessions("2026-12-05", "2026-12-10");
    expect(rows.map((r) => [r.startedAt.slice(0, 10), r.timeKnown]).sort()).toEqual([["2026-12-08", true], ["2026-12-09", false]]);
  });
});
