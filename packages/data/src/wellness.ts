// Waga i regeneracja w trybie lokalnym: jeden wpis `wellness_days` na dzień (unique user_id + day, jak w bazie).
// Dane zdrowotne — nigdy publicznie. Trend wagi i flagi liczy @wydolni/core (wellness.ts, recovery.ts).

import type { Tables } from "@wydolni/db";
import { localCollection, type CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { KeyValueStore } from "./store";

export type WellnessDay = Tables<"wellness_days">;

export type WellnessValues = Partial<
  Pick<WellnessDay, "weight_kg" | "sleep_minutes" | "sleep_quality" | "resting_hr" | "hrv_ms" | "readiness" | "steps" | "mood" | "energy" | "note">
>;

const mine = (row: WellnessDay) => row.user_id === LOCAL_USER_ID;

export function createWellnessRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const days = localCollection<WellnessDay>(store, "wellness_days", options);

  return {
    days,

    async getDay(day: string): Promise<WellnessDay | null> {
      return (await days.list((d) => mine(d) && d.day === day))[0] ?? null;
    },

    /** Wpisy z zakresu [from, to] (włącznie), od najstarszego dnia. */
    async range(from: string, to: string): Promise<WellnessDay[]> {
      const rows = await days.list((d) => mine(d) && d.day >= from && d.day <= to);
      return rows.sort((a, b) => a.day.localeCompare(b.day));
    },

    /** Zapis dnia: uzupełnia istniejący wpis albo tworzy nowy (źródło nowego wpisu: ręcznie albo podane, np. import). */
    async saveDay(day: string, values: WellnessValues, source: WellnessDay["source"] = "manual"): Promise<WellnessDay> {
      const current = (await days.list((d) => mine(d) && d.day === day))[0];
      if (current) return days.update(current.id, values);
      return days.insert({
        user_id: LOCAL_USER_ID,
        day,
        source,
        weight_kg: values.weight_kg ?? null,
        sleep_minutes: values.sleep_minutes ?? null,
        sleep_quality: values.sleep_quality ?? null,
        resting_hr: values.resting_hr ?? null,
        hrv_ms: values.hrv_ms ?? null,
        readiness: values.readiness ?? null,
        steps: values.steps ?? null,
        mood: values.mood ?? null,
        energy: values.energy ?? null,
        note: values.note ?? null,
      });
    },

    removeDay(id: string) {
      return days.remove(id);
    },

    exportAll() {
      return days.exportAll();
    },

    clear() {
      return days.clear();
    },
  };
}

export type WellnessRepo = ReturnType<typeof createWellnessRepo>;
