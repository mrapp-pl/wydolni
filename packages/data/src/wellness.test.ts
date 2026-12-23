import { describe, expect, it } from "vitest";
import { LOCAL_USER_ID } from "./index";
import { memoryStore } from "./store";
import { withRemote } from "./remote";
import { supabaseRemote } from "./supabase";
import { fakeSupabase } from "./testing/fake-supabase";
import { createWellnessRepo } from "./wellness";

describe("createWellnessRepo", () => {
  it("jeden wpis na dzień: drugi zapis uzupełnia pierwszy", async () => {
    const repo = createWellnessRepo(memoryStore());
    await repo.saveDay("2026-11-02", { weight_kg: 71.4 });
    await repo.saveDay("2026-11-02", { resting_hr: 46, sleep_minutes: 420 });
    const rows = await repo.days.list();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: LOCAL_USER_ID, source: "manual", weight_kg: 71.4, resting_hr: 46, sleep_minutes: 420, hrv_ms: null });
  });

  it("saveDays gives the same rows as saveDay for every day, with one read and one bulk write", async () => {
    const fake = fakeSupabase({ userId: "11111111-1111-4111-8111-111111111111" });
    const bulk = createWellnessRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    const single = createWellnessRepo(memoryStore());
    const rows = [
      { day: "2026-11-01", values: { sleep_minutes: 400 } },
      { day: "2026-11-02", values: { resting_hr: 46 } },
      { day: "2026-11-01", values: { hrv_ms: 60 } },
      { day: "2026-11-03", values: { weight_kg: 70 } },
    ];
    for (const repo of [bulk, single]) {
      await repo.saveDay("2026-11-02", { weight_kg: 71, resting_hr: 50 });
      await repo.saveDay("2026-11-03", { weight_kg: 70, sleep_minutes: 300 });
    }
    fake.reads.length = 0;
    await bulk.saveDays(rows, "garmin");
    expect(fake.reads).toHaveLength(1);
    for (const { day, values } of rows) await single.saveDay(day, values, "garmin");
    const plain = async (repo: typeof bulk) => (await repo.range("2026-01-01", "2026-12-31")).map(({ id: _id, created_at: _c, updated_at: _u, ...row }) => row);
    expect(await plain(bulk)).toEqual(await plain(single));
  });

  it("new days written in bulk all name the same columns (a missing one would be saved as null, not as its default)", async () => {
    const fake = fakeSupabase({ userId: "11111111-1111-4111-8111-111111111111" });
    const repo = createWellnessRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    await repo.saveDay("2026-11-01", { weight_kg: 70 });
    await repo.saveDays(
      [
        { day: "2026-11-02", values: { sleep_minutes: 400 } },
        { day: "2026-11-03", values: { resting_hr: 46, steps: undefined } },
        { day: "2026-11-04", values: {} },
      ],
      "health",
    );
    const columns = fake.rows("wellness_days").map((row) => Object.keys(row).sort().join());
    expect(columns).toHaveLength(4);
    expect(new Set(columns).size).toBe(1);
  });

  it("zakres dni posortowany po dniu", async () => {
    const repo = createWellnessRepo(memoryStore());
    await repo.saveDay("2026-11-02", { weight_kg: 71 });
    await repo.saveDay("2026-10-30", { weight_kg: 72 });
    await repo.saveDay("2026-10-01", { weight_kg: 74 });
    expect((await repo.range("2026-10-27", "2026-11-02")).map((r) => r.day)).toEqual(["2026-10-30", "2026-11-02"]);
    expect(await repo.getDay("2026-10-01")).toMatchObject({ weight_kg: 74 });
    expect(await repo.getDay("2026-10-02")).toBeNull();
  });

  it("usuwanie, eksport i czyszczenie", async () => {
    const repo = createWellnessRepo(memoryStore());
    const row = await repo.saveDay("2026-11-02", { steps: 9000 });
    await repo.saveDay("2026-11-01", { steps: 7000 });
    await repo.removeDay(row.id);
    expect(await repo.exportAll()).toHaveLength(1);
    await repo.clear();
    expect(await repo.exportAll()).toEqual([]);
  });
});
