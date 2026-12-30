import type { Page } from "@playwright/test";
import { addDays, startOfWeek, todayLocal } from "@wydolni/core/calendar";
import { memoryStore } from "@wydolni/data";
import { createModulesRepo } from "@wydolni/data/modules";
import { createPlanRepo } from "@wydolni/data/plan";
import { createRacesRepo } from "@wydolni/data/races";
import { createStrengthRepo } from "@wydolni/data/strength";

/** Monday of the current week: the invented running plan starts there. */
export const monday = () => startOfWeek(todayLocal());

// An invented runner for the ready strength plans: optionally a ten-week running plan (intervals on Tuesday, tempo on
// Thursday, long run on Sunday) with a main race at the end of week 6, and optionally a strength plan already running.
export async function seedRunner(page: Page, { running = false, plan = null }: { running?: boolean; plan?: "dated" | null } = {}): Promise<void> {
  const store = memoryStore();
  await createModulesRepo(store).save(["running", "strength"]);
  if (running) {
    const repo = createPlanRepo(store);
    const week = ["E1", "V1", "E1", "P1", "E1", null, "D1"];
    const race = addDays(monday(), 41);
    for (let d = 0; d < 70; d++) {
      const unit = week[d % 7];
      if (unit && addDays(monday(), d) !== race) await repo.add({ day: addDays(monday(), d), unit, distanceKm: unit === "D1" ? 18 : 9 });
    }
    await createRacesRepo(store).add({ name: "Bieg Testowy", raceDate: race, distanceKm: 10, priority: "A" });
  }
  if (plan === "dated") {
    const repo = createStrengthRepo(store);
    const program = await repo.createProgram({ title: "Siła zimą", weeks: 2 });
    for (const [n, label] of (["A", "B"] as const).entries()) {
      const session = await repo.addSession(program.id, 1, label);
      await repo.addPrescription(session.id, { exercise: "Rumuński martwy ciąg", catalog_key: "romanian-deadlift", reps_text: "8", sets: 3, rir: "rir2", coach_comment: "Plecy proste." });
      await repo.updateSession(session.id, { planned_on: addDays(todayLocal(), 2 + n * 3) });
    }
  }
  const rows: Record<string, string> = {};
  for (const key of (await store.getAllKeys?.()) ?? []) rows[key] = (await store.getItem(key)) ?? "";
  await page.addInitScript((all) => {
    if (window.localStorage.getItem("e2e:seeded")) return; // a reload keeps what the test did
    for (const [k, v] of Object.entries(all)) window.localStorage.setItem(k, v);
    window.localStorage.setItem("e2e:seeded", "1");
  }, rows);
}
