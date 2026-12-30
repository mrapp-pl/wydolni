// Nawyki i ich odhaczenia w trybie lokalnym (tabele `habits`, `habit_logs`). Serię dni i automatyczne zaliczenie
// kroków liczy @wydolni/core (habits.ts); tu tylko zapis. Odhaczenie = wiersz w `habit_logs` (brak wiersza = nie).

import { type HabitKind, type HabitStreak, HABIT_DEFAULTS, habitStreak, isHabitDone } from "@wydolni/core/habits";
import type { Tables } from "@wydolni/db";
import { type CollectionOptions, localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { optionalCollection } from "./optional";
import type { KeyValueStore } from "./store";

export type HabitRow = Tables<"habits">;
export type HabitLogRow = Tables<"habit_logs">;

export function habitKindOf(row: Pick<HabitRow, "kind">): HabitKind {
  return row.kind === "steps" || row.kind === "water" || row.kind === "stretching" ? row.kind : "custom";
}

export interface HabitInput {
  name: string;
  kind: HabitKind;
  target?: number | null;
}

/** Kopia usuniętego nawyku do przywrócenia. */
export interface HabitSnapshot {
  name: string;
  kind: HabitRow["kind"];
  target: number | null;
  active: boolean;
  days: string[];
}

export interface HabitStatus {
  habit: HabitRow;
  kind: HabitKind;
  /** zaliczony w wybranym dniu (ręcznie albo automatycznie z kroków) */
  done: boolean;
  /** odhaczony ręcznie w wybranym dniu */
  checked: boolean;
  streak: HabitStreak;
}

const mine = <T extends { user_id: string }>(row: T) => row.user_id === LOCAL_USER_ID;

export function createHabitsRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const habits = localCollection<HabitRow>(store, "habits", options);
  const logs = localCollection<HabitLogRow>(store, "habit_logs", options);

  /** Kroki z „Waga i regeneracja” (null, gdy modułu jeszcze nie ma w magazynie). */
  async function stepsByDay(from: string, to: string): Promise<Map<string, number>> {
    const wellness = await optionalCollection<Tables<"wellness_days">>(store, "wellness_days", options);
    const rows = wellness ? await wellness.list((w) => mine(w) && w.day >= from && w.day <= to) : [];
    return new Map(rows.filter((r) => typeof r.steps === "number").map((r) => [r.day, r.steps as number]));
  }

  return {
    habits,
    logs,

    /** Aktywne nawyki w kolejności dodania. */
    list() {
      return habits.list((h) => mine(h) && h.active);
    },

    async add(input: HabitInput): Promise<HabitRow> {
      const name = input.name.trim();
      if (name.length === 0 || name.length > 80) throw new RangeError("habit name length (1-80)");
      const target = input.target ?? HABIT_DEFAULTS[input.kind];
      return habits.insert({ user_id: LOCAL_USER_ID, name, kind: input.kind, target: target ?? null, active: true });
    },

    archive(id: string) {
      return habits.update(id, { active: false });
    },

    /** Usuwa nawyk razem z odhaczeniami (jak kaskada w bazie). */
    async remove(id: string) {
      for (const log of await logs.list((l) => l.habit_id === id)) await logs.remove(log.id);
      await habits.remove(id);
    },

    /** Usuwa nawyk (jak `remove`) i zwraca kopię do przywrócenia przez `restore` (np. „Cofnij” po usunięciu). */
    async removeWithSnapshot(id: string): Promise<HabitSnapshot | null> {
      const habit = (await habits.list((h) => h.id === id))[0];
      if (!habit) return null;
      const days = (await logs.list((l) => l.habit_id === id)).map((l) => l.day);
      await this.remove(id);
      return { name: habit.name, kind: habit.kind, target: habit.target, active: habit.active, days };
    },

    /** Przywraca nawyk z kopii razem z odhaczeniami (nowy identyfikator wiersza, te same wartości i dni). */
    async restore(snapshot: HabitSnapshot): Promise<HabitRow> {
      const row = await habits.insert({ user_id: LOCAL_USER_ID, name: snapshot.name, kind: snapshot.kind, target: snapshot.target, active: snapshot.active });
      for (const day of snapshot.days) await logs.insert({ user_id: LOCAL_USER_ID, habit_id: row.id, day });
      return row;
    },

    /** Odhacza albo cofa odhaczenie nawyku w danym dniu. */
    async setChecked(habitId: string, day: string, checked: boolean): Promise<void> {
      const existing = await logs.list((l) => mine(l) && l.habit_id === habitId && l.day === day);
      if (checked && existing.length === 0) await logs.insert({ user_id: LOCAL_USER_ID, habit_id: habitId, day });
      if (!checked) for (const l of existing) await logs.remove(l.id);
    },

    /** Stan każdego aktywnego nawyku w `day`: zaliczenie (także z kroków) i seria (historia do 365 dni). `stepsAllowed` = zgoda na Dane o zdrowiu; bez niej kroków nie czytamy. */
    async statusFor(day: string, historyFrom: string, stepsAllowed: boolean | Promise<boolean> = true): Promise<HabitStatus[]> {
      const [rows, allLogs, steps] = await Promise.all([
        habits.list((h) => mine(h) && h.active),
        logs.list((l) => mine(l) && l.day >= historyFrom && l.day <= day),
        Promise.resolve(stepsAllowed).then((ok) => (ok ? stepsByDay(historyFrom, day) : new Map<string, number>())),
      ]);
      return rows.map((habit) => {
        const kind = habitKindOf(habit);
        const checkedDays = new Set(allLogs.filter((l) => l.habit_id === habit.id).map((l) => l.day));
        const doneDays = new Set(checkedDays);
        if (kind === "steps") {
          for (const [d, s] of steps) if (isHabitDone({ kind, target: habit.target, checked: false, steps: s })) doneDays.add(d);
        }
        return { habit, kind, done: doneDays.has(day), checked: checkedDays.has(day), streak: habitStreak(doneDays, day) };
      });
    },

    async exportAll() {
      return { habits: await habits.exportAll(), habit_logs: await logs.exportAll() };
    },

    async clear() {
      await Promise.all([logs.clear(), habits.clear()]);
    },
  };
}

export type HabitsRepo = ReturnType<typeof createHabitsRepo>;
