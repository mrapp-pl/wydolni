// „Twoje dane” w trybie lokalnym: eksport (RODO art. 20 — przenoszenie) i usunięcie wszystkich danych
// z urządzenia (RODO art. 17, Apple 5.1.1(v)). Rejestr niżej to jedyna lista kolekcji modułów; test
// `account.test.ts` czerwienieje, gdy repozytorium doda kolekcję bez wpisu tutaj.
// Zawsze dotyczy urządzenia (deviceCollection), także po zalogowaniu: dane konta usuwa `delete_my_account`
// (account-remote.ts), a przeniesienie danych z urządzenia na konto robi migrate.ts.

import { APP_TIME_ZONE, todayLocal } from "@wydolni/core/calendar";
import { deviceCollection, localCollection, type BaseRow } from "./collection";
import { clearDeviceWater } from "./nutrition-settings";
import { LOCAL_PREFIX } from "./optional";
import { activeBackend } from "./remote";
import type { KeyValueStore } from "./store";
import { LOCAL_USER_ID } from "./index";

/** Wspólny prefiks wszystkich kluczy aplikacji w magazynie (kolekcje `wydolni:v1:…`, ustawienia `wydolni:…`). */
export const APP_KEY_PREFIX = "wydolni:";

/** `legal` = zgody i akceptacje Dokumentów (dowody, append-only — consents.ts). */
export type DataModule = "journal" | "plan" | "races" | "profile" | "nutrition" | "shoes" | "wellness" | "legal" | "goals" | "assistant" | "strength";

/** Każda kolekcja trybu lokalnego i moduł, który ją zapisuje. Nazwa kolekcji = nazwa tabeli. */
export const LOCAL_COLLECTIONS = [
  { name: "activities", module: "journal" },
  { name: "activity_streams", module: "journal" },
  { name: "plan_days", module: "plan" },
  { name: "races", module: "races" },
  { name: "race_results", module: "races" },
  { name: "fuel_products", module: "races" },
  { name: "profiles", module: "profile" },
  { name: "athlete_zones", module: "profile" },
  { name: "meals", module: "nutrition" },
  { name: "foods", module: "nutrition" },
  { name: "recipes", module: "nutrition" },
  { name: "nutrition_settings", module: "nutrition" },
  { name: "nutrition_days", module: "nutrition" },
  { name: "food_favorites", module: "nutrition" },
  { name: "meal_templates", module: "nutrition" },
  { name: "water_days", module: "nutrition" },
  { name: "shoes", module: "shoes" },
  { name: "wellness_days", module: "wellness" },
  { name: "consents", module: "legal" },
  { name: "legal_events", module: "legal" },
  { name: "goals", module: "goals" },
  { name: "habits", module: "goals" },
  { name: "habit_logs", module: "goals" },
  { name: "coach_athletes", module: "assistant" },
  { name: "ai_sessions", module: "assistant" },
  { name: "ai_messages", module: "assistant" },
  { name: "ai_settings", module: "assistant" },
  { name: "strength_programs", module: "strength" },
  { name: "strength_sessions", module: "strength" },
  { name: "strength_prescriptions", module: "strength" },
  { name: "strength_exercise_logs", module: "strength" },
  { name: "strength_set_logs", module: "strength" },
  { name: "strength_library", module: "strength" },
] as const satisfies readonly { name: string; module: DataModule }[];

export type LocalCollectionName = (typeof LOCAL_COLLECTIONS)[number]["name"];

/** Rows that belong to another record (the samples of a workout, the sets of a session): people never saved them on their own. */
const PART_OF_OTHER: ReadonlySet<LocalCollectionName> = new Set(["activity_streams", "strength_prescriptions", "strength_exercise_logs", "strength_set_logs"]);

/** Order of the "saved on this device" list; `legal` (consents) has its own section. */
const SUMMARY_MODULES = ["journal", "plan", "races", "profile", "nutrition", "strength", "shoes", "wellness", "goals", "assistant"] as const satisfies readonly DataModule[];

/** Number of entries per module as people count them (a workout is one entry); modules without entries are left out. */
export function moduleCounts(counts: Record<LocalCollectionName, number>): { module: (typeof SUMMARY_MODULES)[number]; count: number }[] {
  return SUMMARY_MODULES.map((module) => ({
    module,
    count: LOCAL_COLLECTIONS.filter((c) => c.module === module && !PART_OF_OTHER.has(c.name)).reduce((sum, c) => sum + counts[c.name], 0),
  })).filter((m) => m.count > 0);
}

export const EXPORT_FORMAT = "wydolni-local-export";
/** Wersja formatu pliku eksportu — podbij przy zmianie kształtu. */
export const EXPORT_FORMAT_VERSION = 1;

export interface DataExport {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_FORMAT_VERSION;
  /** Data eksportu "YYYY-MM-DD" w strefie `time_zone`. */
  exported_on: string;
  /** Chwila eksportu (ISO 8601, UTC). */
  exported_at: string;
  time_zone: string;
  /** local — dane z urządzenia; account — dane konta (po zalogowaniu, `source: "active"`) */
  mode: "local" | "account";
  user_id: string;
  /** Zawartość każdej kolekcji z rejestru (pusta tablica, gdy moduł nic nie zapisał). */
  collections: Record<LocalCollectionName, BaseRow[]>;
  /** Pozostałe klucze aplikacji spoza rejestru (np. ustawienia wyglądu) — żeby eksport niczego nie pominął. */
  other: Record<string, unknown>;
}

export interface AccountOptions {
  now?: () => Date;
  /** Prefiks kolekcji (domyślnie `wydolni:v1:`, jak w localCollection). */
  prefix?: string;
  /** `active`: eksport z bieżącego źródła — po zalogowaniu z konta (domyślnie `device`: tylko urządzenie). */
  source?: "device" | "active";
}

const collectionKey = (name: string, prefix: string) => `${prefix}${name}`;

function parseValue(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** Kopia wszystkich danych aplikacji z magazynu jako obiekt gotowy do JSON.stringify. */
export async function exportAllData(store: KeyValueStore, options: AccountOptions = {}): Promise<DataExport> {
  const now = (options.now ?? (() => new Date()))();
  const prefix = options.prefix ?? LOCAL_PREFIX;
  const backend = options.source === "active" ? await activeBackend(store) : null;
  const open = backend ? localCollection : deviceCollection;
  const collections = {} as Record<LocalCollectionName, BaseRow[]>;
  for (const { name } of LOCAL_COLLECTIONS) {
    collections[name] = await open<BaseRow>(store, name, { prefix }).exportAll();
  }
  const registered = new Set<string>(LOCAL_COLLECTIONS.map(({ name }) => collectionKey(name, prefix)));
  const other: Record<string, unknown> = {};
  for (const key of await appKeys(store)) {
    if (registered.has(key)) continue;
    const raw = await store.getItem(key);
    if (raw !== null) other[key] = parseValue(raw);
  }
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_FORMAT_VERSION,
    exported_on: todayLocal(now),
    exported_at: now.toISOString(),
    time_zone: APP_TIME_ZONE,
    mode: backend ? "account" : "local",
    user_id: backend?.userId ?? LOCAL_USER_ID,
    collections,
    other,
  };
}

/** Nazwa pliku eksportu: `wydolni-dane-RRRR-MM-DD.json` (data w Europe/Warsaw). */
export function exportFileName(data: Pick<DataExport, "exported_on">): string {
  return `wydolni-dane-${data.exported_on}.json`;
}

/** Eksport jako tekst pliku JSON (wcięcia — plik ma być czytelny także dla człowieka). */
export function serializeExport(data: DataExport): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

/** Klucze aplikacji obecne w magazynie (pusta lista, gdy magazyn nie umie wyliczyć kluczy). */
async function appKeys(store: KeyValueStore): Promise<string[]> {
  if (!store.getAllKeys) return [];
  return (await store.getAllKeys()).filter((key) => key.startsWith(APP_KEY_PREFIX));
}

/** Liczba rekordów w każdej kolekcji z rejestru — podsumowanie na ekranie „Twoje dane”. */
export async function countAllData(
  store: KeyValueStore,
  options: Pick<AccountOptions, "prefix"> = {},
): Promise<Record<LocalCollectionName, number>> {
  const prefix = options.prefix ?? LOCAL_PREFIX;
  const counts = {} as Record<LocalCollectionName, number>;
  for (const { name } of LOCAL_COLLECTIONS) {
    counts[name] = (await deviceCollection<BaseRow>(store, name, { prefix }).exportAll()).length;
  }
  return counts;
}

/**
 * Usuwa z urządzenia wszystkie dane aplikacji: każdą kolekcję z rejestru i każdy inny klucz z prefiksem
 * `wydolni:` (np. motyw). Nie dotyka kluczy innych aplikacji. Zwraca liczbę usuniętych kluczy.
 */
export async function deleteAllData(store: KeyValueStore, options: Pick<AccountOptions, "prefix"> = {}): Promise<number> {
  const prefix = options.prefix ?? LOCAL_PREFIX;
  const keys = new Set<string>(await appKeys(store));
  let removed = 0;
  for (const { name } of LOCAL_COLLECTIONS) {
    const key = collectionKey(name, prefix);
    if ((await store.getItem(key)) !== null) removed++;
    keys.delete(key);
    await deviceCollection<BaseRow>(store, name, { prefix }).clear();
  }
  for (const key of keys) {
    await store.removeItem(key);
    removed++;
  }
  return removed;
}

/**
 * Usuwa z urządzenia kolekcje wskazanych modułów (np. dane objęte wycofaną zgodą — consents.ts).
 * Zwraca liczbę usuniętych rekordów.
 */
export async function deleteModuleData(
  store: KeyValueStore,
  modules: readonly DataModule[],
  options: Pick<AccountOptions, "prefix"> = {},
): Promise<number> {
  const prefix = options.prefix ?? LOCAL_PREFIX;
  const wanted = new Set(modules);
  let removed = 0;
  for (const { name, module } of LOCAL_COLLECTIONS) {
    if (!wanted.has(module)) continue;
    const collection = localCollection<BaseRow>(store, name, { prefix });
    removed += (await collection.exportAll()).length;
    await collection.clear();
    if (name === "nutrition_settings") await clearDeviceWater(store);
  }
  return removed;
}
