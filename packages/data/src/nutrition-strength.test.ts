import { describe, expect, it } from "vitest";
import { ENERGY } from "@wydolni/core/nutrition";
import { dayTargetReasons } from "@wydolni/core/target-reasons";
import { createModulesRepo } from "./modules";
import { createNutritionRepo } from "./nutrition";
import { resolveNutritionDay } from "./nutrition-day";
import { memoryStore } from "./store";
import { createStrengthRepo } from "./strength";
import { strengthMinutesByDay } from "./strength-calendar";
import type { Tables } from "@wydolni/db";

const DAY = "2026-12-10";
const settings = { id: "s", user_id: "local", sex: "male", birth_year: 1990, height_cm: 180, weight_kg: 80, deficit_per_day: 0 } as unknown as Tables<"nutrition_settings">;
const base = { day: DAY, settings, profile: null, nutritionDay: null, planDays: [], wellness: [] };
const gymJournal = { local_date: DAY, sport: "strength", duration_s: 2700, distance_m: null } as unknown as Tables<"activities">;

describe("resolveNutritionDay — strength training in the energy need (#2103)", () => {
  it("no strength: unchanged target and source none", () => {
    const r = resolveNutritionDay({ ...base, activities: [] });
    expect(r.strengthMin).toBe(0);
    expect(r.strengthSource).toBe("none");
    expect(r.target?.energy.strength).toBe(0);
  });

  it("module minutes add strengthPerMin × minutes to the need", () => {
    const plain = resolveNutritionDay({ ...base, activities: [] });
    const r = resolveNutritionDay({ ...base, activities: [], strengthMinutes: { [DAY]: 40, "2026-12-11": 60 } });
    expect(r.strengthSource).toBe("module");
    expect(r.strengthMin).toBe(40);
    expect(r.target!.energy.tdee - plain.target!.energy.tdee).toBeCloseTo(40 * ENERGY.strengthPerMin);
  });

  it("a journal strength activity wins over the module estimate (no double count)", () => {
    const r = resolveNutritionDay({ ...base, activities: [gymJournal], strengthMinutes: { [DAY]: 40 } });
    expect(r.strengthSource).toBe("journal");
    expect(r.strengthMin).toBe(45);
    expect(r.target?.energy.strength).toBeCloseTo(45 * ENERGY.strengthPerMin);
  });

  it("'Why this number?' lists the strength row with minutes and kcal", () => {
    const r = resolveNutritionDay({ ...base, activities: [], strengthMinutes: { [DAY]: 40 } });
    const reasons = dayTargetReasons({ target: r.target, kind: r.kind, kindSource: r.kindSource, runKm: r.runKm, runSource: r.runSource, energySource: r.energySource, weightKg: r.weightKg, strengthMin: r.strengthMin, strengthSource: r.strengthSource });
    expect(reasons.find((x) => x.code === "strength")).toEqual({ code: "strength", minutes: 40, kcal: 200, source: "module" });
    const none = dayTargetReasons({ target: r.target, kind: r.kind, kindSource: r.kindSource, runKm: 0, runSource: "none", energySource: "manual", weightKg: 80 });
    expect(none.some((x) => x.code === "strength")).toBe(false);
  });
});

describe("strengthMinutesByDay", () => {
  async function seeded(modules: ("running" | "nutrition" | "strength")[] | null) {
    const store = memoryStore();
    if (modules) await createModulesRepo(store).save(modules);
    let n = 0;
    const repo = createStrengthRepo(store, { newId: () => `id${++n}`, now: () => new Date(`${DAY}T16:00:00Z`) });
    const program = await repo.createProgram({ title: "Siła", weeks: 1 });
    const s = await repo.addSession(program.id, 1, "A");
    const rx = await repo.addPrescription(s.id, { exercise: "przysiad", reps_text: "10", sets: 3, tempo: "2011", rest_text: "150s" });
    for (let k = 1; k <= 3; k++) await repo.logSet(rx.id, { set_no: k });
    await createNutritionRepo(store).saveSettings({ sex: "male", birth_year: 1990, height_cm: 180, weight_kg: 80, deficit_per_day: 0 });
    return store;
  }

  it("estimated minutes per trained day when the strength module is on", async () => {
    // 3 × 10 reps × 4 s + 2 × 150 s + 60 s = 480 s
    expect(await strengthMinutesByDay(await seeded(["running", "strength"]), "2026-12-01", "2026-12-31")).toEqual({ [DAY]: 8 });
  });

  it("empty with the module off or never chosen", async () => {
    expect(await strengthMinutesByDay(await seeded(["running", "nutrition"]), "2026-12-01", "2026-12-31")).toEqual({});
    expect(await strengthMinutesByDay(await seeded(null), "2026-12-01", "2026-12-31")).toEqual({});
  });
});
