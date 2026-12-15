// Dziennik treningowy: aktywności i ich strumienie (tabele `activities` i `activity_streams`).
// Liczenie (podsumowanie, redukcja strumienia, data dnia w Polsce) robi @wydolni/core (prepareImport) —
// repozytorium tylko zapisuje wynik. Plik źródłowy FIT/GPX NIE jest przechowywany w trybie lokalnym.

import type { LoadActivity } from "@wydolni/core/training-load";
import type { ActivityImport, ActivityLap, ActivitySample, ActivitySport, RouteEndpoints } from "@wydolni/core/activity-model";
import type { Tables } from "@wydolni/db";
import { localCollection, type CollectionOptions } from "./collection";
import type { KeyValueStore } from "./store";
import { LOCAL_USER_ID } from "./index";

/** Key of a recording; the account adapter puts the real user id in front and requires the id of its own run. */
const streamPath = (activityId: string) => `${LOCAL_USER_ID}/${activityId}/stream.json`;

/**
 * Źródła, które dziennik zapisuje w trybie lokalnym. `health` = podsumowanie treningu z pliku użytkownika bez
 * strumienia (np. eksport Polar Flow, #2150) — istniejąca wartość enumu `data_source`, bez migracji.
 */
export type JournalSource = "fit" | "gpx" | "manual" | "health";

/** Trening z eksportu konta (bez strumienia): wynik mappera w core, np. `parsePolarSessions`. */
export interface SummaryActivityInput {
  externalId: string;
  sport: ActivitySport;
  startIso: string;
  day: string;
  durationS: number;
  distanceM: number | null;
  avgHr: number | null;
  maxHr?: number | null;
  title?: string | null;
}

/**
 * Wiersz `activities` w trybie lokalnym. Różnice względem bazy:
 * - `updated_at` = null do pierwszej zmiany (nadaje warstwa danych),
 * - `catalog_unit_code` — kod jednostki z katalogu (np. "P3"); w Supabase adapter zamieni go na `catalog_unit_id`
 *   przez `catalog_units.code` (lokalnie nie ma tabeli katalogu, więc `catalog_unit_id` zostaje null).
 */
export type ActivityRow = Omit<Tables<"activities">, "updated_at"> & {
  updated_at: string | null;
  catalog_unit_code: string | null;
};

/**
 * Wiersz `activity_streams` w trybie lokalnym: zamiast ścieżki do pliku w Storage trzyma zredukowany strumień
 * (`samples`, ~1 próbka / `step_s` s) i okrążenia. Format `json` = wynik parsowania, nie oryginalny plik.
 */
export type ActivityStreamRow = Omit<
  Tables<"activity_streams">,
  "updated_at" | "laps" | "format" | "source_format" | "samples" | "step_s" | "route_endpoints" | "privacy_zone_pending"
> & {
  updated_at: string | null;
  format: "json";
  /** format pliku, z którego powstał strumień */
  source_format: "fit" | "gpx" | "tcx";
  laps: ActivityLap[];
  samples: ActivitySample[];
  step_s: number;
  /** start i meta trasy — do przyszłej strefy prywatności (ukrywanie okolic domu przy udostępnianiu) */
  route_endpoints: RouteEndpoints | null;
  privacy_zone_pending: boolean;
};

export interface ManualActivityInput {
  started_at: string;
  local_date: string;
  sport?: ActivitySport;
  title?: string | null;
  duration_s?: number | null;
  distance_m?: number | null;
  avg_hr?: number | null;
  max_hr?: number | null;
  elevation_gain_m?: number | null;
  rpe?: number | null;
  notes?: string | null;
  catalog_unit_code?: string | null;
  /** para butów (`shoes.id`) — przebieg liczy moduł butów */
  shoe_id?: string | null;
}

/** Pola, które użytkownik może zmienić po zapisie. */
export type ActivityPatch = Partial<
  Pick<ActivityRow, "title" | "notes" | "rpe" | "catalog_unit_code" | "sport" | "shoe_id" | "plan_day_id">
>;

type NewActivity = Omit<ActivityRow, "id" | "created_at" | "updated_at">;

/** Źródło wiersza: enum `data_source` nie zna „tcx” (to samo źródło co plik trasy z zegarka) — bez migracji zapisujemy „gpx”; format pliku zostaje w `source_format` strumienia. */
export function importSource(format: "fit" | "gpx" | "tcx"): JournalSource {
  return format === "tcx" ? "gpx" : format;
}

function baseRow(source: JournalSource, startedAt: string, localDate: string): NewActivity {
  return {
    user_id: LOCAL_USER_ID,
    source,
    external_id: null,
    sport: "run",
    title: null,
    started_at: startedAt,
    local_date: localDate,
    duration_s: null,
    elapsed_s: null,
    distance_m: null,
    elevation_gain_m: null,
    elevation_loss_m: null,
    avg_hr: null,
    max_hr: null,
    avg_power: null,
    avg_cadence: null,
    training_load: null,
    rpe: null,
    notes: null,
    catalog_unit_id: null,
    catalog_unit_code: null,
    plan_day_id: null,
    shoe_id: null,
    source_synced_at: null,
    source_expires_at: null,
  };
}

const byStartDesc = (a: ActivityRow, b: ActivityRow) =>
  a.started_at !== b.started_at ? (a.started_at < b.started_at ? 1 : -1) : a.id < b.id ? 1 : -1;

/** Tolerancja przy szukaniu duplikatu importu (ten sam trening z dwóch plików / dwa razy ten sam plik). */
export const DUPLICATE_TOLERANCE_S = 60;

/**
 * Saved from the user's own file. A hand-written entry is not the same record, and a row synced from Strava expires
 * after 7 days, so neither may stop the file from being saved.
 */
export const isOwnFile = (a: Pick<ActivityRow, "source">): boolean => a.source !== "manual" && a.source !== "strava";

/** The columns that come from the file's measurements. */
const measured = ({ totals: t }: ActivityImport) => ({
  duration_s: t.durationS,
  elapsed_s: t.elapsedS,
  distance_m: t.distanceM,
  elevation_gain_m: t.elevationGainM,
  elevation_loss_m: t.elevationLossM,
  avg_hr: t.avgHr,
  max_hr: t.maxHr,
  avg_power: t.avgPower,
  avg_cadence: t.avgCadence,
});

/**
 * Undo of a deletion that has not succeeded yet: id of the deleted workout → ids of the workouts with the same start
 * before the first try. Outside the repository, because a screen may create a new one between two tries.
 */
const restoreTries = new Map<string, ReadonlySet<string>>();

/** What the user may have added to a workout; kept when two copies of it become one. */
const USER_FIELDS = ["title", "rpe", "notes", "shoe_id", "plan_day_id", "catalog_unit_code"] as const;

export function createActivitiesRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const activities = localCollection<ActivityRow>(store, "activities", options);
  const streams = localCollection<ActivityStreamRow>(store, "activity_streams", options);

  const insertStream = (activityId: string, data: ActivityImport): Promise<ActivityStreamRow> =>
    streams.insert({
      user_id: LOCAL_USER_ID,
      activity_id: activityId,
      format: "json",
      source_format: data.format,
      storage_bucket: "local",
      storage_path: streamPath(activityId),
      size_bytes: null,
      sha256: null,
      sample_count: data.samples.length,
      has_gps: data.hasGps,
      has_hr: data.hasHr,
      has_power: data.hasPower,
      laps: data.laps,
      samples: data.samples,
      step_s: data.stepS,
      route_endpoints: data.endpoints,
      privacy_zone_pending: data.endpoints !== null,
    });

  const repo = {
    activities,
    streams,

    /** Aktywności od najnowszej (po `started_at`). */
    async list(): Promise<ActivityRow[]> {
      return (await activities.list()).sort(byStartDesc);
    },

    get: (id: string) => activities.get(id),

    async getStream(activityId: string): Promise<ActivityStreamRow | null> {
      // Filtered by the database: reading every stream to find one is tens of megabytes for a long history.
      return (await streams.listIn("activity_id", [activityId]))[0] ?? null;
    },

    /** Streams of several activities in one read; activities without a stream are missing from the map. */
    async getStreams(activityIds: readonly string[]): Promise<Map<string, ActivityStreamRow>> {
      const found = new Map<string, ActivityStreamRow>();
      for (const s of await streams.listIn("activity_id", activityIds)) if (!found.has(s.activity_id)) found.set(s.activity_id, s);
      return found;
    },

    /** Aktywność z pliku, która zaczęła się (prawie) w tej samej chwili — zapobiega podwójnemu importowi. */
    async findDuplicate(startedAt: string, toleranceS = DUPLICATE_TOLERANCE_S): Promise<ActivityRow | null> {
      const ms = Date.parse(startedAt);
      const rows = await activities.list(
        (a) => isOwnFile(a) && Math.abs(Date.parse(a.started_at) - ms) <= toleranceS * 1000,
      );
      return rows[0] ?? null;
    },

    async addManual(input: ManualActivityInput): Promise<ActivityRow> {
      return activities.insert({
        ...baseRow("manual", input.started_at, input.local_date),
        sport: input.sport ?? "run",
        title: input.title ?? null,
        duration_s: input.duration_s ?? null,
        elapsed_s: input.duration_s ?? null,
        distance_m: input.distance_m ?? null,
        avg_hr: input.avg_hr ?? null,
        max_hr: input.max_hr ?? null,
        elevation_gain_m: input.elevation_gain_m ?? null,
        rpe: input.rpe ?? null,
        notes: input.notes ?? null,
        catalog_unit_code: input.catalog_unit_code ?? null,
        shoe_id: input.shoe_id ?? null,
      });
    },

    /** Podsumowanie treningu z eksportu konta (źródło `health`, bez strumienia; `external_id` chroni przed podwójnym zapisem). */
    async addSummary(input: SummaryActivityInput): Promise<ActivityRow> {
      const existing = (await activities.list((a) => a.external_id === input.externalId))[0];
      if (existing) return existing;
      return activities.insert({
        ...baseRow("health", input.startIso, input.day),
        external_id: input.externalId,
        sport: input.sport,
        title: input.title ?? null,
        duration_s: input.durationS,
        elapsed_s: input.durationS,
        distance_m: input.distanceM,
        avg_hr: input.avgHr,
        max_hr: input.maxHr ?? null,
      });
    },

    /** Zapis wyniku importu (z core `prepareImport`): wiersz aktywności + zredukowany strumień. */
    async addImported(data: ActivityImport): Promise<{ activity: ActivityRow; stream: ActivityStreamRow }> {
      const activity = await activities.insert({
        ...baseRow(importSource(data.format), data.startedAt, data.localDate),
        sport: data.sport,
        title: data.title,
        rpe: data.rpe,
        ...measured(data),
      });
      try {
        const stream = await insertStream(activity.id, data);
        return { activity, stream };
      } catch (error) {
        // bez strumienia nie zostawiamy połowy importu
        await activities.remove(activity.id);
        throw error;
      }
    },

    /** Workouts from files that have no samples: the connection was lost between the two writes (and before the cleanup). */
    async unfinishedImports(): Promise<ActivityRow[]> {
      const rows = await activities.list((a) => a.source === "fit" || a.source === "gpx");
      if (rows.length === 0) return [];
      const whole = new Set(await streams.column("activity_id"));
      return rows.filter((a) => !whole.has(a.id));
    },

    /**
     * Gives an unfinished import its samples and the matching measurements. The row stays, with its id and everything the
     * user has added since. Safe to repeat after a lost connection. A row deleted meanwhile is saved as a new workout.
     */
    async completeImport(id: string, data: ActivityImport): Promise<{ activity: ActivityRow; stream: ActivityStreamRow }> {
      const row = await activities.get(id);
      if (!row) return repo.addImported(data);
      await streams.removeIn("activity_id", [id]);
      const stream = await insertStream(id, data);
      const activity = await activities.update(id, {
        ...measured(data),
        started_at: data.startedAt,
        local_date: data.localDate,
        title: row.title ?? data.title,
        rpe: row.rpe ?? data.rpe,
      });
      return { activity, stream };
    },

    /** Removes an unfinished import whose workout is also saved whole; what the user has added to it fills blanks there. */
    async mergeUnfinished(unfinishedId: string, wholeId: string): Promise<void> {
      const [half, whole] = await Promise.all([activities.get(unfinishedId), activities.get(wholeId)]);
      if (!half || !whole || half.id === whole.id) return;
      const patch = Object.fromEntries(USER_FIELDS.filter((f) => whole[f] === null && half[f] !== null).map((f) => [f, half[f]])) as ActivityPatch;
      if (Object.keys(patch).length > 0) await activities.update(wholeId, patch);
      await repo.removeMany([unfinishedId]);
    },

    /**
     * `addImported` once more after a lost connection: the first try may have reached the database without the answer
     * reaching us, so a row with this exact start and distance is cleared first (the caller has checked that no such
     * workout was saved before; another workout with the same start stays).
     */
    async addImportedAgain(data: ActivityImport): Promise<{ activity: ActivityRow; stream: ActivityStreamRow }> {
      const half = (await activities.listIn("started_at", [data.startedAt])).filter((a) => isOwnFile(a) && Math.abs((a.distance_m ?? 0) - (data.totals.distanceM ?? 0)) < 1);
      await repo.removeMany(half.map((a) => a.id));
      return repo.addImported(data);
    },

    /** Import z kontrolą duplikatu: ten sam trening (±60 s) nie trafia do dziennika drugi raz. */
    async importActivity(
      data: ActivityImport,
    ): Promise<{ status: "added"; activity: ActivityRow } | { status: "duplicate"; activity: ActivityRow }> {
      const existing = await repo.findDuplicate(data.startedAt);
      if (existing) return { status: "duplicate", activity: existing };
      const { activity } = await repo.addImported(data);
      return { status: "added", activity };
    },

    update: (id: string, patch: ActivityPatch) => activities.update(id, patch),

    /** Usuwa aktywność razem z jej strumieniem. */
    async remove(id: string): Promise<void> {
      await repo.removeMany([id]);
    },

    /** Usuwa wiele aktywności naraz (cofnięcie importu całej historii), razem ze strumieniami. */
    async removeMany(ids: readonly string[]): Promise<void> {
      await streams.removeIn("activity_id", ids);
      await activities.removeIn("id", ids);
    },

    /**
     * Cofnięcie usunięcia: zapisuje z powrotem treść aktywności i jej strumienia (to samo, co było przed `remove`).
     * Warstwa danych nadaje nowe `id` i `created_at` — wszystko inne (w tym `shoe_id` i `catalog_unit_code`) zostaje.
     * Safe to repeat after a failure: a copy that an earlier try left behind (the connection was lost after the write) is
     * cleared first. Workouts with this start that were there before the first try stay.
     */
    async restore(activity: ActivityRow, stream: ActivityStreamRow | null): Promise<{ activity: ActivityRow; stream: ActivityStreamRow | null }> {
      const { id: _id, created_at: _created, updated_at: _updated, ...activityFields } = activity;
      const sameStart = await activities.listIn("started_at", [activity.started_at]);
      const before = restoreTries.get(activity.id);
      if (before) {
        const left = sameStart.filter((a) => !before.has(a.id) && a.source === activity.source && Math.abs((a.distance_m ?? 0) - (activity.distance_m ?? 0)) < 1);
        await repo.removeMany(left.map((a) => a.id));
      } else {
        restoreTries.set(activity.id, new Set(sameStart.map((a) => a.id)));
      }
      const restored = await activities.insert(activityFields);
      if (!stream) {
        restoreTries.delete(activity.id);
        return { activity: restored, stream: null };
      }
      try {
        const { id: _sid, created_at: _sc, updated_at: _su, ...streamFields } = stream;
        // The path carries the id of the run, and the account refuses a recording whose path names another run.
        const restoredStream = await streams.insert({ ...streamFields, activity_id: restored.id, storage_path: streamPath(restored.id) });
        restoreTries.delete(activity.id);
        return { activity: restored, stream: restoredStream };
      } catch (error) {
        // bez strumienia nie zostawiamy połowy aktywności
        await activities.remove(restored.id);
        throw error;
      }
    },

    /** Eksport danych dziennika (art. 15/20 RODO). */
    async exportAll() {
      return { activities: await activities.exportAll(), activity_streams: await streams.exportAll() };
    },

    /** Usunięcie całego dziennika (usunięcie konta w trybie lokalnym). */
    async clear(): Promise<void> {
      await streams.clear();
      await activities.clear();
    },
  };
  return repo;
}

export type ActivitiesRepo = ReturnType<typeof createActivitiesRepo>;

export type ActivityDetailData = { activity: ActivityRow | null; stream: ActivityStreamRow | null };

/** Aktywność + strumień; `null`, gdy odczyt z magazynu się nie udał (brak aktywności to `activity: null`). */
export async function loadActivityDetail(repo: Pick<ActivitiesRepo, "get" | "getStream">, id: string): Promise<ActivityDetailData | null> {
  try {
    const [activity, stream] = await Promise.all([repo.get(id), repo.getStream(id)]);
    return { activity, stream };
  } catch {
    return null;
  }
}

/** Lista aktywności od najnowszej; `null`, gdy odczyt z magazynu się nie udał (ekran pokazuje błąd i ponowienie). */
export async function loadActivityList(repo: Pick<ActivitiesRepo, "list">): Promise<ActivityRow[] | null> {
  try {
    return await repo.list();
  } catch {
    return null;
  }
}

/** Activity row -> input of the training-load maths in core (shared by web and phone). */
export function toLoadActivity(a: Pick<ActivityRow, "local_date" | "duration_s" | "rpe" | "sport" | "catalog_unit_code" | "avg_hr">): LoadActivity {
  return { date: a.local_date, durationS: a.duration_s ?? 0, rpe: a.rpe ?? null, sport: a.sport, unitCode: a.catalog_unit_code, avgHr: a.avg_hr ?? null };
}
