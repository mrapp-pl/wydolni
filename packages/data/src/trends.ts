// Odczyt danych do celów i trendów: dzień po dniu waga, kroki, sen, RHR, HRV, nastrój i energia (`wellness_days`)
// oraz suma kcal z posiłków (`meals`). Tylko odczyt kolekcji innych modułów — gdy modułu nie ma, pola są puste.
// Ciało do wzoru (płeć, wzrost, wiek) z „Dane do wyliczeń” żywienia i profilu. Liczenie: @wydolni/core.

import { mealTotals, ageFromBirthYear } from "@wydolni/core/meals";
import type { PlanBody } from "@wydolni/core/goal-plan";
import type { TrendDay } from "@wydolni/core/trends";
import type { Tables } from "@wydolni/db";
import type { CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { type NutritionSettings, settingsWithProfile } from "./nutrition";
import { optionalCollection } from "./optional";
import type { KeyValueStore } from "./store";

const mine = <T extends { user_id: string }>(row: T) => row.user_id === LOCAL_USER_ID;
const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export interface TrendData {
  days: TrendDay[];
  /** płeć, wzrost i wiek do szacunku ze wzoru; null = brak „Dane do wyliczeń” */
  body: PlanBody | null;
  /** dzienniki, które w ogóle istnieją w magazynie */
  has: { wellness: boolean; meals: boolean };
}

export function createTrendsReader(store: KeyValueStore, options: CollectionOptions = {}) {
  return {
    /** Dni z zakresu [from, to] mające jakikolwiek wpis, od najstarszego. */
    async load(from: string, to: string, today: string): Promise<TrendData> {
      const [wellness, meals, settings, profiles] = await Promise.all([
        optionalCollection<Tables<"wellness_days">>(store, "wellness_days", options),
        optionalCollection<Tables<"meals">>(store, "meals", options),
        optionalCollection<NutritionSettings>(store, "nutrition_settings", options),
        optionalCollection<Tables<"profiles">>(store, "profiles", options),
      ]);
      const [wRows, mRows, sRows, profile] = await Promise.all([
        wellness ? wellness.list((w) => mine(w) && w.day >= from && w.day <= to) : Promise.resolve([]),
        meals ? meals.list((m) => mine(m) && m.day >= from && m.day <= to) : Promise.resolve([]),
        settings ? settings.list(mine) : Promise.resolve([]),
        profiles ? profiles.get(LOCAL_USER_ID) : Promise.resolve(null),
      ]);

      const byDay = new Map<string, TrendDay>();
      const at = (day: string) => {
        const existing = byDay.get(day);
        if (existing) return existing;
        const created: TrendDay = { day };
        byDay.set(day, created);
        return created;
      };
      for (const w of wRows) {
        Object.assign(at(w.day), {
          weightKg: num(w.weight_kg),
          steps: num(w.steps),
          sleepHours: num(w.sleep_minutes) === null ? null : (w.sleep_minutes as number) / 60,
          rhr: num(w.resting_hr),
          hrv: num(w.hrv_ms),
          mood: num(w.mood),
          energy: num(w.energy),
        });
      }
      const mealsByDay = new Map<string, Tables<"meals">[]>();
      for (const m of mRows) mealsByDay.set(m.day, [...(mealsByDay.get(m.day) ?? []), m]);
      for (const [day, list] of mealsByDay) at(day).intakeKcal = mealTotals(list).kcal;

      const effective = settingsWithProfile(sRows[0] ?? null, profile ? { birth_year: profile.birth_year, height_cm: profile.height_cm } : null);
      const body: PlanBody | null = effective
        ? { sex: effective.sex, heightCm: effective.height_cm, ageYears: ageFromBirthYear(effective.birth_year, today) }
        : null;
      return {
        days: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
        body,
        has: { wellness: wellness !== null, meals: meals !== null },
      };
    },
  };
}

export type TrendsReader = ReturnType<typeof createTrendsReader>;
