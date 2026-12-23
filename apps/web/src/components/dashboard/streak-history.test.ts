// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { addDays } from "@wydolni/core/calendar";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { getStore } from "@/lib/data";
import { buildTiles, loadDashboard } from "./model";

const today = "2026-12-23";

/** Invented runs: one a week for `weeks` weeks, without the weeks (counted back from this one) in `skip`. */
async function runWeekly(weeks: number, skip: number[] = []) {
  const repo = createActivitiesRepo(getStore());
  for (let i = 0; i < weeks; i++) {
    if (skip.includes(i)) continue;
    const day = addDays(today, -7 * i);
    await repo.addManual({ started_at: `${day}T07:00:00.000Z`, local_date: day, distance_m: 8000, duration_s: 2880 });
  }
}
const streak = async () => buildTiles(await loadDashboard(today), today, { health_data: false, nutrition_data: false } as never, null).find((x) => x.key === "streak")?.value;

describe("streak of weeks on Today", () => {
  beforeEach(() => window.localStorage.clear());

  it("does not stop at the half year that Today reads", async () => {
    await runWeekly(60);
    expect(await streak()).toBe("60");
  });

  it("a rest week exactly where the half year ends does not cut it", async () => {
    await runWeekly(60, [26]);
    expect(await streak()).toBe("59");
  });

  it("a shorter streak stays as it was", async () => {
    await runWeekly(10);
    expect(await streak()).toBe("10");
  });
});
