import type { Page } from "@playwright/test";
import { addDays } from "@wydolni/core/calendar";
import type { AppModule } from "@wydolni/core/app-modules";
import { memoryStore } from "@wydolni/data";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createConsentsRepo } from "@wydolni/data/consents";
import { createModulesRepo } from "@wydolni/data/modules";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { createPlanRepo, type PlanDayInput } from "@wydolni/data/plan";
import { createProfileRepo, type UserType } from "@wydolni/data/profile";
import { createStrengthRepo } from "@wydolni/data/strength";
import { createWellnessRepo } from "@wydolni/data/wellness";

// Invented people opening Today at 6 a.m. or 9 p.m. (#2316, #2315). Local mode, sample values only: the entries
// are built with the real data-layer repos on an in-memory store and copied into the test browser's localStorage.

export const TODAY_PEOPLE = ["new", "coached", "tired", "no-plan", "food", "strength", "two-runs", "run-strength"] as const;
export type TodayPerson = (typeof TODAY_PEOPLE)[number];
export type Moment = "morning" | "evening";

/** A Wednesday: threshold run in the sample plan, inside the "last week" window. */
export const TODAY = "2026-12-23";
/** 6:10 and 21:05 in Warsaw (winter time). */
export const CLOCK: Record<Moment, string> = { morning: `${TODAY}T05:10:00.000Z`, evening: `${TODAY}T20:05:00.000Z` };

const SAMPLE_WEEK: Record<number, PlanDayInput | undefined> = {
  0: { day: "", unit: "P1", title: "Bieg progowy", distanceKm: 10, durationS: 52 * 60, phase: "B" },
  2: { day: "", unit: "E4", title: "Trucht regeneracyjny", distanceKm: 6, durationS: 36 * 60, phase: "B" },
  4: { day: "", unit: "D1", title: "Wybieganie", distanceKm: 16, durationS: 100 * 60, phase: "B" },
  6: { day: "", unit: "E1", title: "Bieg spokojny", distanceKm: 8, durationS: 48 * 60, phase: "B" },
};
/** Today of the "two-runs" person: the morning run is done and logged, the second one is still planned. */
const SECOND_RUN: PlanDayInput = { day: TODAY, unit: "E4", title: "Trucht regeneracyjny", distanceKm: 5, durationS: 30 * 60, phase: "B" };
const slotOf = (offset: number) => ((offset % 7) + 7) % 7;

export async function buildTodaySeed(person: TodayPerson, moment: Moment): Promise<Record<string, string>> {
  if (person === "new") return {};
  const store = memoryStore();
  const now = () => new Date(CLOCK[moment]);
  const evening = moment === "evening";
  const twoRuns = person === "two-runs";
  const freeDay = person === "run-strength";
  const lowSignals = person === "tired" || twoRuns;
  const planned = person === "coached" || person === "tired" || twoRuns || freeDay;
  const runsHere = planned || person === "no-plan";
  const body = person !== "strength";
  const food = person === "coached" || person === "tired" || person === "food";

  const type: UserType = person === "food" ? "lifestyle" : person === "no-plan" ? "runner" : "both";
  const modules: AppModule[] = person === "food" ? ["nutrition"] : person === "strength" ? ["strength"] : person === "no-plan" ? ["running"] : freeDay ? ["running", "strength"] : ["running", "nutrition"];
  const profile = createProfileRepo(store, { now });
  await profile.save({ displayName: "Ola", birthYear: 1990, level: "B", heightCm: 168, ageConfirmed: true, userType: type, startGoal: null, modules });
  await createModulesRepo(store).save(modules);
  if (runsHere) await profile.addVersion({ validFrom: addDays(TODAY, -60), source: "manual", hrMax: 188, hrRest: 50, paceZones: { basis: { kind: "10k", timeSeconds: 50 * 60 }, t10k: 300 } });

  const consents = createConsentsRepo(store);
  if (body) await consents.grant("health_data", { text: "e2e sample consent", channel: "web" });
  if (food) await consents.grant("nutrition_data", { text: "e2e sample consent", channel: "web" });

  if (planned) {
    const plan = createPlanRepo(store, { now });
    const rows: PlanDayInput[] = [];
    for (let offset = -14; offset <= 13; offset++) {
      const unit = SAMPLE_WEEK[slotOf(offset)];
      if (unit && !(freeDay && offset === 0)) rows.push({ ...unit, day: addDays(TODAY, offset) });
      if (twoRuns && offset === 0) rows.push(SECOND_RUN);
    }
    await plan.replacePlanned(addDays(TODAY, -14), addDays(TODAY, 13), rows);
    for (const row of await plan.listRange(addDays(TODAY, -14), TODAY)) {
      const second = twoRuns && row.day === TODAY && row.title === SECOND_RUN.title;
      if (row.day < TODAY || (evening && !second) || (twoRuns && !second)) await plan.setStatus(row.id, "done");
      if (row.day === TODAY && !second) await plan.update(row.id, { coach_note: "Trzy odcinki po 2 km, przerwa 2 min truchtu. Zacznij spokojniej niż ostatnio." });
    }
  }

  if (runsHere) {
    const activities = createActivitiesRepo(store, { now });
    for (let offset = -28; offset <= (evening || twoRuns ? 0 : -1); offset++) {
      const unit = SAMPLE_WEEK[slotOf(offset)];
      if (!unit || (freeDay && offset === 0)) continue;
      const day = addDays(TODAY, offset);
      const km = unit.distanceKm ?? 8;
      await activities.addManual({ started_at: `${day}T06:30:00.000Z`, local_date: day, sport: "run", title: unit.title ?? "Bieg", duration_s: Math.round(km * 330), distance_m: km * 1000, avg_hr: 145, rpe: 4 });
    }
  }

  if (body) {
    const wellness = createWellnessRepo(store, { now });
    for (let offset = -30; offset <= 0; offset++) {
      const off = lowSignals && offset > -4;
      await wellness.saveDay(addDays(TODAY, offset), {
        weight_kg: 66 + (slotOf(offset) % 3) * 0.1,
        sleep_minutes: off ? 310 : 440 + slotOf(offset) * 4,
        resting_hr: off ? 63 : 52 + (slotOf(offset) % 3),
        hrv_ms: off ? 38 : 62 + (slotOf(offset) % 5),
        steps: 7000 + slotOf(offset) * 300,
      });
    }
  }

  if (food) {
    const nutrition = createNutritionRepo(store, { now });
    for (const offset of [-5, -4, -3, -2, 0]) {
      if (offset === 0 && !evening) continue;
      const day = addDays(TODAY, offset);
      await nutrition.addMeal({ day, meal_type: "breakfast", name: "Owsianka z bananem", grams: 350, kcal: 480, protein_g: 16, carbs_g: 82, fat_g: 10 });
      await nutrition.addMeal({ day, meal_type: "lunch", name: "Kurczak, ryż i warzywa", grams: 450, kcal: 640, protein_g: 45, carbs_g: 78, fat_g: 14 });
      await nutrition.addWater(day, 1000);
    }
  }

  if (person === "strength" || freeDay) {
    const strength = createStrengthRepo(store, { now });
    const program = await strength.createProgram({ title: "Siła zimą", weeks: 1 });
    const session = await strength.addSession(program.id, 1, "A");
    await strength.updateSession(session.id, { planned_on: TODAY });
    for (const [exercise, load] of [["Przysiad", "60 kg"], ["Hip thrust", "80 kg"], ["Podciąganie", ""]] as const) {
      const p = await strength.addPrescription(session.id, { exercise, sets: 3, reps_text: "6", load_text: load, rir: "2" });
      if (!evening) continue;
      for (const set_no of [1, 2, 3]) await strength.logSet(p.id, { set_no, reps_done: 6, load_kg: 60, done: true });
      await strength.setExerciseStatus(p.id, "done");
    }
  }

  const out: Record<string, string> = {};
  for (const key of (await store.getAllKeys?.()) ?? []) {
    const value = await store.getItem(key);
    if (value !== null) out[key] = value;
  }
  return out;
}

/** Fixes the browser date and writes the person's entries before the first page script (once per context). */
export async function openTodayAs(page: Page, person: TodayPerson, moment: Moment): Promise<void> {
  const seed = await buildTodaySeed(person, moment);
  await page.clock.setFixedTime(new Date(CLOCK[moment]));
  await page.addInitScript((entries: Record<string, string>) => {
    if (window.localStorage.getItem("wydolni.e2e.seeded")) return;
    for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
    window.localStorage.setItem("wydolni.e2e.seeded", "1");
  }, seed);
}
