import { describe, expect, it } from "vitest";
import type { NutritionRepo } from "./nutrition";
import { loadWeekRampInfo, loadWeekRampTag } from "./week-ramp-load";

// Plan week: Mon 2026-12-07..Sun 2026-12-13. Weekly load (minutes × RPE 5): 150, 175, 200, 225.
const run = (local_date: string, minutes: number) => ({ local_date, duration_s: minutes * 60, rpe: 5, sport: "run" });
const history = [run("2026-11-10", 30), run("2026-11-17", 35), run("2026-11-24", 35), run("2026-11-26", 5), run("2026-12-01", 45)];
const day = (d: string, minutes: number | null, status = "planned") => ({ day: d, planned_duration_s: minutes === null ? null : minutes * 60, catalog_unit_id: null, race_id: null, status });

function repo(plan: ReturnType<typeof day>[] | null, activities: ReturnType<typeof run>[] | null = history) {
  return { activitiesBetween: async () => activities, planDaysBetween: async () => plan } as unknown as Pick<NutritionRepo, "activitiesBetween" | "planDaysBetween">;
}

describe("loadWeekRampTag", () => {
  it("returns ramping when the planned week is a third rise", async () => {
    expect(await loadWeekRampTag(repo([day("2026-12-08", 65), day("2026-12-10", 65), day("2026-12-12", 65)]), "2026-12-07")).toBe("ramping");
  });

  it("returns lighter when the planned week is at least 15% below the last finished week", async () => {
    expect(await loadWeekRampTag(repo([day("2026-12-08", 20), day("2026-12-10", 20)]), "2026-12-07")).toBe("lighter");
  });

  it("stays silent when a planned session has no duration", async () => {
    expect(await loadWeekRampTag(repo([day("2026-12-08", 65), day("2026-12-10", null)]), "2026-12-07")).toBeNull();
  });

  it("ignores skipped sessions (a skipped one without a duration does not silence the tag)", async () => {
    expect(await loadWeekRampTag(repo([day("2026-12-08", 65), day("2026-12-10", null, "skipped")]), "2026-12-07")).toBe("ramping");
  });

  it("stays silent without an activity log, a plan, or enough finished weeks", async () => {
    expect(await loadWeekRampTag(repo(null), "2026-12-07")).toBeNull();
    expect(await loadWeekRampTag(repo([day("2026-12-08", 65)], null), "2026-12-07")).toBeNull();
    expect(await loadWeekRampTag(repo([day("2026-12-08", 65)], history.slice(0, 2)), "2026-12-07")).toBeNull();
  });
});

describe("loadWeekRampInfo", () => {
  it("adds the planned change vs the last finished week (225 -> 780 is +247%)", async () => {
    const info = await loadWeekRampInfo(repo([day("2026-12-08", 65), day("2026-12-10", 65), day("2026-12-12", 65)]), "2026-12-07");
    expect(info?.tag).toBe("ramping");
    expect(info?.changePct).toBe(Math.round((780 / 225 - 1) * 100));
  });

  it("is null when there is no tag", async () => {
    expect(await loadWeekRampInfo(repo(null), "2026-12-07")).toBeNull();
  });
});
