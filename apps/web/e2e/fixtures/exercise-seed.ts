import type { Page } from "@playwright/test";
import type { AppModule } from "@wydolni/core/app-modules";
import { memoryStore } from "@wydolni/data";
import { createModulesRepo } from "@wydolni/data/modules";
import { createStrengthRepo } from "@wydolni/data/strength";

// An invented gym user for the exercise browser: a two-session plan, three logged deadlift sessions and one own film.
// Built with the real data-layer repos on an in-memory store, then copied into the test browser's localStorage.
export async function seedGym(page: Page, { modules = ["running", "strength"], plan = true }: { modules?: AppModule[]; plan?: boolean } = {}): Promise<void> {
  const store = memoryStore();
  await createModulesRepo(store).save(modules);
  if (plan) {
    const day = 86_400_000;
    let clock = Date.now() - 21 * day;
    const repo = createStrengthRepo(store, { now: () => new Date(clock) });
    const program = await repo.createProgram({ title: "Siła zimą", weeks: 1 });
    for (const [label, load] of [["A", 60], ["B", 65], ["C", 70]] as const) {
      const session = await repo.addSession(program.id, 1, label);
      const rx = await repo.addPrescription(session.id, {
        exercise: "Rumuński martwy ciąg", catalog_key: "romanian-deadlift", reps_text: "8", sets: 3, rir: "rir2", load_text: `${load}kg`,
      });
      for (const n of [1, 2, 3]) await repo.logSet(rx.id, { set_no: n, reps_done: 8, load_kg: load, rir: 2 });
      await repo.setExerciseStatus(rx.id, "done");
      clock += 7 * day;
    }
    const next = await repo.addSession(program.id, 1, "D");
    await repo.addPrescription(next.id, { exercise: "Deska", catalog_key: "plank", reps_text: "40", sets: 3 });
    await repo.importLibrary([{ name: "Rumuński martwy ciąg", videoUrl: "https://example.com/rdl", group: "Tył uda", catalogKey: "romanian-deadlift" }]);
  }
  const rows: Record<string, string> = {};
  for (const key of (await store.getAllKeys?.()) ?? []) rows[key] = (await store.getItem(key)) ?? "";
  await page.addInitScript((all) => {
    if (window.localStorage.getItem("e2e:seeded")) return; // a reload keeps what the test did
    for (const [k, v] of Object.entries(all)) window.localStorage.setItem(k, v);
    window.localStorage.setItem("e2e:seeded", "1");
  }, rows);
}
