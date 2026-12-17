import { describe, expect, it } from "vitest";
import { LOCAL_USER_ID } from "./index";
import { memoryStore } from "./store";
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

  it("zapis z kalendarza: null czyści wagę i sen, reszta dnia zostaje", async () => {
    const repo = createWellnessRepo(memoryStore());
    await repo.saveDay("2026-11-02", { weight_kg: 71.4, sleep_minutes: 450, resting_hr: 46 });
    await repo.saveDay("2026-11-02", { weight_kg: null, sleep_minutes: null });
    expect(await repo.getDay("2026-11-02")).toMatchObject({ weight_kg: null, sleep_minutes: null, resting_hr: 46 });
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
