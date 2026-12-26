// Odczyt danych do celów i trendów: dzień po dniu waga, kroki, sen, RHR, HRV, nastrój i energia (`wellness_days`)
// oraz suma kcal z posiłków (`meals`). Tylko odczyt kolekcji innych modułów — gdy modułu nie ma, pola są puste.
// Ciało do wzoru (płeć, wzrost, wiek) z „Dane do wyliczeń” żywienia i profilu. Liczenie: @wydolni/core.

import { mealTotals, ageFromBirthYear } from "@wydolni/core/meals";
import type { PlanBody } from "@wydolni/core/goal-plan";
import type { GrantedConsents } from "@wydolni/core/consent-scope";
import type { TrendDay } from "@wydolni/core/trends";
import type { Tables } from "@wydolni/db";
import type { BaseRow, Collection, CollectionOptions } from "./collection";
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
    /**
     * Dni z zakresu [from, to] mające jakikolwiek wpis, od najstarszego. With `consents`, meals, wellness days and
     * the nutrition settings are read only when their consent is granted; the profile does not wait. Without it the caller is behind a gate.
     */
    async load(from: string, to: string, today: string, consents?: Promise<GrantedConsents>): Promise<TrendData> {
      const allowed = async (purpose: keyof GrantedConsents) => consents === undefined || (await consents)[purpose] === true;
      const readGated = async <T extends BaseRow>(purpose: keyof GrantedConsents, name: string, read: (rows: Collection<T>) => Promise<T[]>) => {
        const collection = (await allowed(purpose)) ? await optionalCollection<T>(store, name, options) : null;
        return { exists: collection !== null, rows: collection ? await read(collection) : [] };
      };
      const [wellness, meals, settings, profile] = await Promise.all([
        readGated<Tables<"wellness_days">>("health_data", "wellness_days", (rows) => rows.listBetween("day", from, to, mine)),
        readGated<Tables<"meals">>("nutrition_data", "meals", (rows) => rows.listBetween("day", from, to, mine)),
        readGated<NutritionSettings>("nutrition_data", "nutrition_settings", (rows) => rows.list(mine)),
        optionalCollection<Tables<"profiles">>(store, "profiles", options).then((profiles) => (profiles ? profiles.get(LOCAL_USER_ID) : null)),
      ]);

      const byDay = new Map<string, TrendDay>();
      const at = (day: string) => {
        const existing = byDay.get(day);
        if (existing) return existing;
        const created: TrendDay = { day };
        byDay.set(day, created);
        return created;
      };
      for (const w of wellness.rows) {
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
      for (const m of meals.rows) mealsByDay.set(m.day, [...(mealsByDay.get(m.day) ?? []), m]);
      for (const [day, list] of mealsByDay) at(day).intakeKcal = mealTotals(list).kcal;

      const effective = settingsWithProfile(settings.rows[0] ?? null, profile ? { birth_year: profile.birth_year, height_cm: profile.height_cm } : null);
      const body: PlanBody | null = effective
        ? { sex: effective.sex, heightCm: effective.height_cm, ageYears: ageFromBirthYear(effective.birth_year, today) }
        : null;
      return {
        days: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
        body,
        has: { wellness: wellness.exists, meals: meals.exists },
      };
    },
  };
}

export type TrendsReader = ReturnType<typeof createTrendsReader>;
