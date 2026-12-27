// Profil (profiles) i wersje stref (athlete_zones) w trybie lokalnym. Strefy i tempa liczy @wydolni/core
// (athleteZones); tu zapisujemy dane wejściowe i wynik jako nową wersję — historia zostaje.

import type { AppModule } from "@wydolni/core/app-modules";
import { isAllowedHeightCm } from "@wydolni/core/athlete";
import { readHrReportLimits } from "@wydolni/core/zones";
import type { Json, Tables } from "@wydolni/db";
import { type CollectionOptions, localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { NutritionSettings } from "./nutrition";
import type { KeyValueStore } from "./store";

export type ProfileRow = Tables<"profiles">;
export type ZonesRow = Tables<"athlete_zones">;
export type AthleteLevel = NonNullable<ProfileRow["level"]>;
export type ZoneSource = ZonesRow["source"];
export type UserType = NonNullable<ProfileRow["user_type"]>;
export type StartGoal = NonNullable<ProfileRow["start_goal"]>;

/** Wynik bazowy (ten sam kształt co T10kSource w core). */
export type ZoneBasis =
  | { kind: "10k" | "5k" | "hm"; timeSeconds: number }
  | { kind: "test30"; distanceKm: number; beginner?: boolean };

/** Zawartość `athlete_zones.pace_zones` zapisywana przez aplikację. */
export interface StoredPaceZones {
  basis: ZoneBasis | null;
  /** T10K (s/km) w chwili zapisu */
  t10k: number | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const pos = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/** Bezpieczny odczyt `pace_zones`. */
export function readPaceZones(value: Json | null | undefined): StoredPaceZones {
  if (!isObj(value)) return { basis: null, t10k: null };
  const b = value.basis;
  let basis: ZoneBasis | null = null;
  if (isObj(b)) {
    if ((b.kind === "10k" || b.kind === "5k" || b.kind === "hm") && pos(b.timeSeconds)) basis = { kind: b.kind, timeSeconds: b.timeSeconds };
    else if (b.kind === "test30" && pos(b.distanceKm)) basis = { kind: "test30", distanceKm: b.distanceKm, ...(b.beginner === true ? { beginner: true } : {}) };
  }
  return { basis, t10k: pos(value.t10k) ? value.t10k : null };
}

/** The limit of `profiles.display_name`. */
export const DISPLAY_NAME_MAX_LENGTH = 80;

/** Characters as the database counts them (an emoji is one, not two). */
export const displayNameLength = (name: string): number => [...name].length;

export interface ProfileInput {
  /** Name shown to the other side of a coach link; saved trimmed, empty = no name (null). */
  displayName?: string | null;
  birthYear?: number | null;
  level?: AthleteLevel | null;
  /** wzrost w cm (120–230); null czyści pole — żywienie wraca wtedy do „Dane do wyliczeń” */
  heightCm?: number | null;
  /** oświadczenie 16+ (zapisujemy moment) */
  ageConfirmed?: boolean;
  /** biegacz / lifestyle / oba (onboarding) */
  userType?: UserType | null;
  /** cel wybrany przy onboardingu */
  startGoal?: StartGoal | null;
  /** włączone moduły aplikacji (`profiles.modules`); null = nie wybrano */
  modules?: readonly AppModule[] | null;
}

export interface ZonesInput {
  validFrom: string;
  source: ZoneSource;
  hrMax?: number | null;
  hrRest?: number | null;
  lthr?: number | null;
  lt1Hr?: number | null;
  lt2Hr?: number | null;
  lt1PaceSecPerKm?: number | null;
  lt2PaceSecPerKm?: number | null;
  paceZones: StoredPaceZones;
  /**
   * wynik resolveHrZones z core, zapisywany jako JSON. Strefy to migawka do podglądu historii; `report` (granice
   * przepisane z raportu z badania) to dane wejściowe — czyta je `athleteInputFromZones`.
   */
  hrZones?: unknown;
  raceResultId?: string | null;
  note?: string | null;
}

/** Najnowsza wersja: valid_from malejąco, potem [created_at, id] malejąco. */
const newestFirst = (a: ZonesRow, b: ZonesRow) =>
  b.valid_from.localeCompare(a.valid_from) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id);

export function createProfileRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  // Profil ma id = id użytkownika (jak profiles.id = auth.uid()).
  const profiles = localCollection<ProfileRow>(store, "profiles", { ...options, newId: () => LOCAL_USER_ID });
  const zones = localCollection<ZonesRow>(store, "athlete_zones", options);
  const now = options.now ?? (() => new Date());

  /**
   * Keeps the birth year and height in the nutrition settings equal to the profile: a coach with access to the diet
   * reads them there, not in the profile, and must get the same calorie target. Only updates settings that exist. The
   * profile is already saved, so a refusal (for example no nutrition consent) is not an error here.
   */
  async function syncNutritionBody(saved: ProfileRow): Promise<void> {
    try {
      const settings = localCollection<NutritionSettings>(store, "nutrition_settings", options);
      const row = (await settings.list((s) => s.user_id === LOCAL_USER_ID))[0];
      if (!row) return;
      const birth_year = saved.birth_year ?? row.birth_year;
      const height_cm = saved.height_cm ?? row.height_cm;
      if (birth_year !== row.birth_year || height_cm !== row.height_cm) await settings.update(row.id, { birth_year, height_cm });
    } catch {
      // The athlete's own target comes from the profile, so it stays right.
    }
  }

  async function history(): Promise<ZonesRow[]> {
    return (await zones.list((z) => z.user_id === LOCAL_USER_ID)).sort(newestFirst);
  }

  return {
    profiles,
    zones,

    get: () => profiles.get(LOCAL_USER_ID),

    async save(input: ProfileInput): Promise<ProfileRow> {
      if (input.heightCm !== undefined && input.heightCm !== null && !isAllowedHeightCm(input.heightCm)) {
        throw new RangeError("height_cm out of range (120-230)");
      }
      const displayName = input.displayName?.trim() || null;
      if (displayName !== null && displayNameLength(displayName) > DISPLAY_NAME_MAX_LENGTH) throw new RangeError("display_name too long");
      const existing = await profiles.get(LOCAL_USER_ID);
      const patch = {
        ...(input.displayName !== undefined ? { display_name: displayName } : {}),
        ...(input.birthYear !== undefined ? { birth_year: input.birthYear } : {}),
        ...(input.level !== undefined ? { level: input.level } : {}),
        ...(input.heightCm !== undefined ? { height_cm: input.heightCm } : {}),
        ...(input.userType !== undefined ? { user_type: input.userType } : {}),
        ...(input.startGoal !== undefined ? { start_goal: input.startGoal } : {}),
        ...(input.modules !== undefined ? { modules: input.modules === null ? null : [...input.modules] } : {}),
        ...(input.ageConfirmed === true && !existing?.age_confirmed_at ? { age_confirmed_at: now().toISOString() } : {}),
        ...(input.ageConfirmed === false ? { age_confirmed_at: null } : {}),
      };
      if (existing) {
        const saved = await profiles.update(LOCAL_USER_ID, patch);
        if (input.birthYear !== undefined || input.heightCm !== undefined) await syncNutritionBody(saved);
        return saved;
      }
      return profiles.insert({
        display_name: null,
        birth_year: null,
        level: null,
        height_cm: null,
        age_confirmed_at: null,
        avatar_path: null,
        bio: null,
        is_public: false,
        locale: "pl",
        public_fields: [],
        username: null,
        user_type: null,
        start_goal: null,
        modules: null,
        ...patch,
      });
    },

    /** Historia wersji stref (najnowsza pierwsza). */
    history,

    /** Wersja obowiązująca w danym dniu: najnowsza z valid_from ≤ dzień. */
    async current(day: string): Promise<ZonesRow | null> {
      return (await history()).find((z) => z.valid_from <= day) ?? null;
    },

    addVersion(input: ZonesInput): Promise<ZonesRow> {
      return zones.insert({
        user_id: LOCAL_USER_ID,
        valid_from: input.validFrom,
        source: input.source,
        race_result_id: input.raceResultId ?? null,
        hr_max: input.hrMax ?? null,
        hr_rest: input.hrRest ?? null,
        lthr: input.lthr ?? null,
        lt1_hr: input.lt1Hr ?? null,
        lt2_hr: input.lt2Hr ?? null,
        lt1_pace_s_per_km: input.lt1PaceSecPerKm ?? null,
        lt2_pace_s_per_km: input.lt2PaceSecPerKm ?? null,
        threshold_power: null,
        hr_zones: input.hrZones === undefined || input.hrZones === null ? null : (JSON.parse(JSON.stringify(input.hrZones)) as Json),
        pace_zones: input.paceZones as unknown as Json,
        note: input.note ?? null,
        created_by: LOCAL_USER_ID,
      });
    },

    async exportAll() {
      return { profiles: await profiles.exportAll(), athlete_zones: await zones.exportAll() };
    },

    async clear() {
      await zones.clear();
      await profiles.clear();
    },
  };
}

export type ProfileRepo = ReturnType<typeof createProfileRepo>;

/** Wejście do athleteZones (core) z wersji stref. */
export function athleteInputFromZones(row: ZonesRow | null | undefined) {
  if (!row) return null;
  const pace = readPaceZones(row.pace_zones);
  const hrReport = readHrReportLimits(row.hr_zones);
  return {
    basis: pace.basis,
    t10k: pace.t10k,
    hrmax: row.hr_max,
    lthr: row.lthr,
    lt1: row.lt1_hr,
    lt2: row.lt2_hr,
    lt2PaceSecPerKm: row.lt2_pace_s_per_km,
    ...(hrReport ? { hrReport } : {}),
  };
}

/**
 * Czy wersję stref dodał ktoś inny niż właściciel konta, czyli jego trener (`zones_write`). Własna wersja ma zawsze id
 * właściciela; pusty autor = trener, który usunął swoje konto.
 */
export const isCoachVersion = (row: Pick<ZonesRow, "created_by">): boolean => row.created_by !== LOCAL_USER_ID;
