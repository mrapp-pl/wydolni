// Przeniesienie danych z urządzenia na konto przy pierwszym logowaniu (tryb lokalny → Supabase).
//
// Serwer nadaje nowe id (trigger `enforce_server_defaults`), więc powiązania między kolekcjami (aktywność → but,
// wynik → start, posiłek → produkt…) przepisujemy według mapy stare id → nowe id. Mapa po każdym wierszu
// trafia do magazynu urządzenia, więc przerwane przeniesienie można wznowić bez duplikatów. Wiersz w drodze też jest
// zapisany (`sendingKey`): gdy serwer go przyjął, a odpowiedź nie doszła, wznowienie szuka go na koncie. Dopiero gdy wszystko
// się uda, kopia w urządzeniu jest czyszczona. Danych Stravy w urządzeniu nie ma (integracja tylko po stronie serwera).
// Dane z zakresu zgód art. 9 (waga i regeneracja, żywienie, cele zdrowotne) przechodzą na konto tylko, gdy konto ma
// daną zgodę (`@wydolni/core/consent-scope`). Bez niej zostają w urządzeniu i przejdą przy kolejnym przeniesieniu.

import { ARTICLE9_PURPOSES, requiredConsent, type Article9Purpose, type GrantedConsents } from "@wydolni/core/consent-scope";
import { deviceCollection, type BaseRow, type Collection, type FilterField } from "./collection";
import { consentStatesFrom } from "./consents";
import { LOCAL_USER_ID } from "./index";
import { LOCAL_PREFIX } from "./optional";
import type { CollectionBackend } from "./remote";
import type { KeyValueStore } from "./store";
import { isAccountTable, isCopyOf, isUniqueViolation } from "./supabase";

type Row = Record<string, unknown>;

/** Kolejność przenoszenia: najpierw kolekcje, do których inne się odwołują. `refs`: pole → kolekcja docelowa. */
export const MIGRATION_PLAN: readonly { name: string; refs: Readonly<Record<string, string>> }[] = [
  { name: "shoes", refs: {} },
  { name: "races", refs: {} },
  { name: "plan_days", refs: { race_id: "races" } },
  { name: "activities", refs: { plan_day_id: "plan_days", shoe_id: "shoes" } },
  { name: "activity_streams", refs: { activity_id: "activities" } },
  { name: "race_results", refs: { race_id: "races", activity_id: "activities" } },
  { name: "athlete_zones", refs: { race_result_id: "race_results" } },
  { name: "foods", refs: {} },
  { name: "recipes", refs: {} },
  { name: "meals", refs: { food_id: "foods", recipe_id: "recipes" } },
  { name: "wellness_days", refs: {} },
  { name: "nutrition_settings", refs: {} },
  { name: "nutrition_days", refs: {} },
  { name: "food_favorites", refs: { food_id: "foods" } },
  { name: "meal_templates", refs: {} },
  { name: "water_days", refs: {} },
  { name: "goals", refs: { race_id: "races" } },
  { name: "habits", refs: {} },
  { name: "habit_logs", refs: { habit_id: "habits" } },
  { name: "coach_athletes", refs: {} },
  { name: "ai_sessions", refs: { athlete_id: "coach_athletes" } },
  { name: "ai_messages", refs: { session_id: "ai_sessions" } },
  { name: "ai_settings", refs: {} },
  { name: "strength_programs", refs: {} },
  { name: "strength_sessions", refs: { program_id: "strength_programs" } },
  { name: "strength_prescriptions", refs: { session_id: "strength_sessions" } },
  { name: "strength_exercise_logs", refs: { prescription_id: "strength_prescriptions" } },
  { name: "strength_set_logs", refs: { exercise_log_id: "strength_exercise_logs" } },
  { name: "strength_library", refs: {} },
];

/** Pola profilu z urządzenia, które uzupełniają konto (tylko puste na koncie). Wiek potwierdza onboarding. */
const PROFILE_FIELDS = ["display_name", "level", "height_cm", "user_type", "start_goal"] as const;

const progressKey = (userId: string) => `wydolni:migration:${userId}`;
/** The row being sent right now. Still there on the next run = its answer never came, so the account may already have it. */
const sendingKey = (userId: string) => `wydolni:migration-sending:${userId}`;
const dismissedKey = (userId: string) => `wydolni:migration-dismissed:${userId}`;

/** Mapa stare id → nowe id (null = pominięty, bo konto już miało taki wpis). */
type Progress = Record<string, Record<string, string | null>>;

export interface PendingMigration {
  /** Liczba wpisów w urządzeniu, które mają tabelę na koncie. */
  total: number;
  counts: Record<string, number>;
  /** Użytkownik wybrał „Zostaw w urządzeniu” na tym koncie. */
  dismissed: boolean;
  /** Wpisy, które czekają w urządzeniu na zgodę na koncie (nie wliczone do `total`). */
  heldForConsent: Partial<Record<Article9Purpose, number>>;
}

export interface MigrationResult {
  moved: Record<string, number>;
  /** Wpisy pominięte, bo konto miało już wpis z tym samym kluczem (np. ten sam dzień wagi). */
  skipped: number;
  /** Kolekcje bez tabeli na koncie — zostały w urządzeniu. */
  keptOnDevice: string[];
  /** Wpisy bez zgody na koncie — zostały w urządzeniu. */
  heldForConsent: Partial<Record<Article9Purpose, number>>;
}

export interface MigrationOptions {
  prefix?: string;
  onProgress?: (done: number, total: number) => void;
}

async function readProgress(store: KeyValueStore, userId: string): Promise<Progress> {
  const raw = await store.getItem(progressKey(userId));
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as Progress) : {};
  } catch {
    return {};
  }
}

const deviceRows = (store: KeyValueStore, name: string, prefix: string) =>
  deviceCollection<BaseRow>(store, name, { prefix }).exportAll();

/** Zgody art. 9 na koncie (konto bez obsługi zgód = brak zgód). */
async function accountConsents(backend: CollectionBackend): Promise<GrantedConsents> {
  if (!backend.consents) return {};
  const states = consentStatesFrom(await backend.consents.list());
  return Object.fromEntries(ARTICLE9_PURPOSES.map((p) => [p, states[p].granted]));
}

/** Wiersze kolekcji podzielone na te, które wolno przenieść, i czekające na zgodę. */
function splitByConsent(name: string, rows: BaseRow[], granted: GrantedConsents) {
  const allowed: BaseRow[] = [];
  const held: Partial<Record<Article9Purpose, number>> = {};
  for (const row of rows) {
    const purpose = requiredConsent(name, row as BaseRow & Row);
    if (purpose === null || granted[purpose] === true) allowed.push(row);
    else held[purpose] = (held[purpose] ?? 0) + 1;
  }
  return { allowed, held };
}

/** Ile wpisów łącznie czeka w urządzeniu na zgodę na koncie. */
export function heldCount(held: Partial<Record<Article9Purpose, number>>): number {
  return ARTICLE9_PURPOSES.reduce((sum, purpose) => sum + (held[purpose] ?? 0), 0);
}

function addHeld(into: Partial<Record<Article9Purpose, number>>, from: Partial<Record<Article9Purpose, number>>) {
  for (const purpose of ARTICLE9_PURPOSES) {
    if (from[purpose]) into[purpose] = (into[purpose] ?? 0) + from[purpose];
  }
}

/** Ile danych z urządzenia czeka na przeniesienie na to konto. */
export async function pendingMigration(
  store: KeyValueStore,
  backend: CollectionBackend,
  options: Pick<MigrationOptions, "prefix"> = {},
): Promise<PendingMigration> {
  const prefix = options.prefix ?? LOCAL_PREFIX;
  const granted = await accountConsents(backend);
  const counts: Record<string, number> = {};
  const heldForConsent: Partial<Record<Article9Purpose, number>> = {};
  let total = 0;
  for (const name of [...MIGRATION_PLAN.map((step) => step.name), "profiles"]) {
    if (!backend.handles(name)) continue;
    const { allowed, held } = splitByConsent(name, await deviceRows(store, name, prefix), granted);
    if (allowed.length > 0) counts[name] = allowed.length;
    total += allowed.length;
    addHeld(heldForConsent, held);
  }
  return { total, counts, dismissed: (await store.getItem(dismissedKey(backend.userId))) !== null, heldForConsent };
}

/** „Zostaw w urządzeniu” — nie pytaj więcej na tym koncie (dane zostają, widoczne po wylogowaniu). */
export async function dismissMigration(store: KeyValueStore, backend: CollectionBackend): Promise<void> {
  await store.setItem(dismissedKey(backend.userId), new Date().toISOString());
}

/** The account's copy of a row that was sent without an answer; null when it never arrived. */
async function arrivedCopy(target: Collection<BaseRow>, name: string, row: Row, refs: Readonly<Record<string, string>>, map: Record<string, string | null>) {
  if (!isAccountTable(name)) return null;
  // By a link where there is one: streams are tens of kilobytes each and must not be read all at once.
  const link = Object.keys(refs).find((field) => typeof row[field] === "string");
  const rows = link ? await target.listIn(link as FilterField<BaseRow>, [row[link] as string]) : await target.exportAll();
  const known = new Set(Object.values(map));
  return rows.find((saved) => !known.has(saved.id) && isCopyOf(name, row, saved)) ?? null;
}

function remap(row: Row, refs: Readonly<Record<string, string>>, progress: Progress): Row {
  const out = { ...row };
  for (const [field, target] of Object.entries(refs)) {
    const old = out[field];
    if (typeof old === "string") out[field] = progress[target]?.[old] ?? null;
  }
  return out;
}

/** Przepisanie powiązań, których nie da się opisać polem: składniki przepisu i ścieżka strumienia. */
function remapSpecial(name: string, row: Row, progress: Progress): Row {
  if (name === "recipes" && Array.isArray(row.ingredients)) {
    return {
      ...row,
      ingredients: (row.ingredients as Row[]).map((item) =>
        typeof item.food_id === "string" ? { ...item, food_id: progress.foods?.[item.food_id] ?? item.food_id } : item,
      ),
    };
  }
  if (name === "activity_streams" && typeof row.activity_id === "string") {
    return { ...row, storage_path: `${LOCAL_USER_ID}/${row.activity_id}/stream.json` };
  }
  return row;
}

/**
 * Przenosi dane z urządzenia na konto. Wznawialne: po błędzie wywołaj ponownie — przeniesione wiersze są pomijane.
 * Po sukcesie czyści przeniesione kolekcje w urządzeniu (ustawienia urządzenia, np. motyw, zostają).
 */
export async function migrateDeviceToAccount(
  store: KeyValueStore,
  backend: CollectionBackend,
  options: MigrationOptions = {},
): Promise<MigrationResult> {
  const prefix = options.prefix ?? LOCAL_PREFIX;
  const progress = await readProgress(store, backend.userId);
  const save = () => store.setItem(progressKey(backend.userId), JSON.stringify(progress));

  const steps = MIGRATION_PLAN.filter((step) => backend.handles(step.name));
  const keptOnDevice = MIGRATION_PLAN.filter((step) => !backend.handles(step.name)).map((step) => step.name);
  const granted = await accountConsents(backend);
  const sources = new Map<string, BaseRow[]>();
  const heldIn = new Set<string>();
  const heldForConsent: Partial<Record<Article9Purpose, number>> = {};
  for (const step of steps) {
    const { allowed, held } = splitByConsent(step.name, await deviceRows(store, step.name, prefix), granted);
    sources.set(step.name, allowed);
    if (Object.keys(held).length > 0) heldIn.add(step.name);
    addHeld(heldForConsent, held);
  }
  const total = [...sources.values()].reduce((sum, rows) => sum + rows.length, 0);

  const unanswered = await store.getItem(sendingKey(backend.userId));
  const moved: Record<string, number> = {};
  let skipped = 0;
  let done = 0;
  for (const step of steps) {
    const target = backend.collection<BaseRow>(step.name);
    if (!target) continue;
    const map = (progress[step.name] ??= {});
    for (const source of sources.get(step.name) ?? []) {
      if (!(source.id in map)) {
        const { id: _id, created_at: _created, updated_at: _updated, ...rest } = source as BaseRow & Row;
        const row = remapSpecial(step.name, remap(rest, step.refs, progress), progress);
        const sending = `${step.name}/${source.id}`;
        const arrived = sending === unanswered ? await arrivedCopy(target, step.name, row, step.refs, map) : null;
        if (!arrived) await store.setItem(sendingKey(backend.userId), sending);
        try {
          map[source.id] = (arrived ?? (await target.insert(row))).id;
          moved[step.name] = (moved[step.name] ?? 0) + 1;
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          map[source.id] = null;
          skipped++;
        }
        await save();
      }
      options.onProgress?.(++done, total);
    }
  }

  await mergeProfile(store, backend, prefix);

  for (const step of steps) {
    const device = deviceCollection(store, step.name, { prefix });
    // Kolekcja z wpisami czekającymi na zgodę: usuwamy tylko przeniesione (i pominięte jako duplikaty).
    if (heldIn.has(step.name)) for (const row of sources.get(step.name) ?? []) await device.remove(row.id);
    else await device.clear();
  }
  if (backend.handles("profiles")) await deviceCollection(store, "profiles", { prefix }).clear();
  await store.removeItem(progressKey(backend.userId));
  await store.removeItem(sendingKey(backend.userId));
  return { moved, skipped, keptOnDevice, heldForConsent };
}

/** Profil z urządzenia uzupełnia tylko puste pola profilu konta (konto ma pierwszeństwo). */
async function mergeProfile(store: KeyValueStore, backend: CollectionBackend, prefix: string): Promise<void> {
  const profiles = backend.collection<BaseRow & Row>("profiles");
  const local = (await deviceRows(store, "profiles", prefix))[0] as (BaseRow & Row) | undefined;
  if (!profiles || !local) return;
  const account = await profiles.get(LOCAL_USER_ID);
  if (!account) return;
  const patch: Row = {};
  for (const field of PROFILE_FIELDS) {
    if ((account[field] ?? null) === null && (local[field] ?? null) !== null) patch[field] = local[field];
  }
  if (Object.keys(patch).length > 0) await profiles.update(LOCAL_USER_ID, patch);
}
