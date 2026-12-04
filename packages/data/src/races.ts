// Kalendarz startów (races) i wyniki (race_results) w trybie lokalnym.
// Prognoza i plan tempa liczy @wydolni/core; tu zapisujemy przedział prognozy w `pacing_plan`
// (do kalibracji prognoza vs wynik) i `predicted_time_s` (środek przedziału).

import type { UserRaceEventInput } from "@wydolni/core/race-ics";
import type { Json, Tables } from "@wydolni/db";
import { type CollectionOptions, type RowPatch, localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { PlanDayRow } from "./plan";
import type { KeyValueStore } from "./store";

export type RaceRow = Tables<"races">;
export type RaceResultRow = Tables<"race_results">;
export type RacePriority = RaceRow["priority"];
export type RaceStatus = RaceRow["status"];

/** Profil trasy z pliku GPX: tylko [dystans m, wysokość m] co 100 m — bez współrzędnych. */
export interface RaceCourseData {
  points: [number, number][];
  /** dystans trasy z pliku (m), przed skalowaniem do dystansu oficjalnego */
  sourceDistanceM: number;
  name?: string | null;
}

/** Ustawienia planera fuelingu dla startu. */
export interface RaceFuelSettings {
  /** produkty w kolejności rotacji (id domyślnych albo własnych) */
  productIds: string[];
  carbsPerHourG?: number;
  caffeine?: boolean;
  caffeineMgPerKg?: number;
  /** kofeina z kawy rano (mg) */
  coffeeMg?: number;
  /** masa ciała do planu (kg) — tylko gdy biegacz wpisał ją tutaj */
  weightKg?: number;
  /** punkty odżywcze (km); brak = co 5 km */
  aidStationsKm?: number[];
}

/** Zawartość `races.pacing_plan` zapisywana przez aplikację (pole prywatne — widok publiczny go nie ma). */
export interface RacePacingData {
  /** przedział prognozy (s) w chwili zapisu */
  prediction?: { fast: number; slow: number };
  /** wynik bazowy, z którego liczono prognozę */
  basis?: { distanceKm: number; timeS: number };
  /** przewyższenie trasy (m) */
  elevationGainM?: number;
  /** spadki trasy (m), gdy znamy profil */
  elevationLossM?: number;
  /** godzina startu "HH:MM" (Europe/Warsaw) */
  startTime?: string;
  course?: RaceCourseData;
  fuel?: RaceFuelSettings;
  /** buty startowe (id z modułu butów) */
  shoeId?: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Bezpieczny odczyt `pacing_plan` (dane z magazynu traktujemy jak dane z zewnątrz). */
export function readPacing(value: Json | null | undefined): RacePacingData {
  if (!isObj(value)) return {};
  const out: RacePacingData = {};
  const p = value.prediction;
  if (isObj(p) && isNum(p.fast) && isNum(p.slow) && p.fast > 0 && p.slow >= p.fast) out.prediction = { fast: p.fast, slow: p.slow };
  const b = value.basis;
  if (isObj(b) && isNum(b.distanceKm) && isNum(b.timeS) && b.distanceKm > 0 && b.timeS > 0) out.basis = { distanceKm: b.distanceKm, timeS: b.timeS };
  if (isNum(value.elevationGainM) && value.elevationGainM >= 0) out.elevationGainM = value.elevationGainM;
  if (isNum(value.elevationLossM) && value.elevationLossM >= 0) out.elevationLossM = value.elevationLossM;
  if (typeof value.startTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime)) out.startTime = value.startTime;
  if (typeof value.shoeId === "string" && value.shoeId) out.shoeId = value.shoeId;
  const course = readCourse(value.course);
  if (course) out.course = course;
  const fuel = readFuel(value.fuel);
  if (fuel) out.fuel = fuel;
  return out;
}

function readCourse(value: unknown): RaceCourseData | undefined {
  if (!isObj(value) || !Array.isArray(value.points) || !isNum(value.sourceDistanceM) || value.sourceDistanceM <= 0) return undefined;
  const points: [number, number][] = [];
  for (const p of value.points) {
    if (!Array.isArray(p) || !isNum(p[0]) || !isNum(p[1])) return undefined;
    if (points.length && p[0] <= points[points.length - 1]![0]) return undefined;
    points.push([p[0], p[1]]);
  }
  if (points.length < 2) return undefined;
  return { points, sourceDistanceM: value.sourceDistanceM, name: typeof value.name === "string" ? value.name : null };
}

function readFuel(value: unknown): RaceFuelSettings | undefined {
  if (!isObj(value) || !Array.isArray(value.productIds)) return undefined;
  const out: RaceFuelSettings = { productIds: value.productIds.filter((x): x is string => typeof x === "string" && x !== "") };
  if (isNum(value.carbsPerHourG) && value.carbsPerHourG >= 0) out.carbsPerHourG = value.carbsPerHourG;
  if (typeof value.caffeine === "boolean") out.caffeine = value.caffeine;
  if (isNum(value.caffeineMgPerKg) && value.caffeineMgPerKg >= 0) out.caffeineMgPerKg = value.caffeineMgPerKg;
  if (isNum(value.coffeeMg) && value.coffeeMg >= 0) out.coffeeMg = value.coffeeMg;
  if (isNum(value.weightKg) && value.weightKg > 0) out.weightKg = value.weightKg;
  if (Array.isArray(value.aidStationsKm)) out.aidStationsKm = value.aidStationsKm.filter((x): x is number => isNum(x) && x > 0);
  return out;
}

export interface RaceInput {
  name: string;
  raceDate: string;
  distanceKm: number;
  priority: RacePriority;
  goalTimeS?: number | null;
  location?: string | null;
  notes?: string | null;
  pacing?: RacePacingData;
  predictedTimeS?: number | null;
}

export interface ResultInput {
  officialTimeS: number;
  placeOverall?: number | null;
  placeCategory?: number | null;
  lessons?: string | null;
  /** aktywność z dziennika z dnia startu i jej splity (km | czas | tempo) */
  activityId?: string | null;
  splits?: Json | null;
}

/** Pola strony startu, których nie nadpisuje zapis prognozy z formularza. */
const DETAIL_KEYS = ["startTime", "course", "fuel", "shoeId", "elevationLossM"] as const satisfies readonly (keyof RacePacingData)[];

const byDate = (a: RaceRow, b: RaceRow) => a.race_date.localeCompare(b.race_date) || a.id.localeCompare(b.id);

export function createRacesRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const races = localCollection<RaceRow>(store, "races", options);
  const results = localCollection<RaceResultRow>(store, "race_results", options);
  // Odpowiednik ON DELETE SET NULL (plan_days.race_id) z bazy.
  const planDays = localCollection<PlanDayRow>(store, "plan_days", options);

  const mine = (r: { user_id: string }) => r.user_id === LOCAL_USER_ID;

  async function list(): Promise<RaceRow[]> {
    return (await races.list(mine)).sort(byDate);
  }

  return {
    races,
    results,
    list,

    /** Starty od dziś (włącznie), najbliższy pierwszy; tylko zaplanowane. */
    async upcoming(today: string): Promise<RaceRow[]> {
      return (await list()).filter((r) => r.race_date >= today && r.status === "planned");
    },

    get: (id: string) => races.get(id),

    add(input: RaceInput): Promise<RaceRow> {
      return races.insert({
        user_id: LOCAL_USER_ID,
        name: input.name.trim(),
        race_date: input.raceDate,
        distance_m: Math.round(input.distanceKm * 1000 * 10) / 10,
        priority: input.priority,
        status: "planned",
        location: input.location ?? null,
        url: null,
        goal_time_s: input.goalTimeS ?? null,
        predicted_time_s: input.predictedTimeS ? Math.round(input.predictedTimeS) : null,
        pacing_plan: input.pacing ? (JSON.parse(JSON.stringify(input.pacing)) as Json) : null,
        notes: input.notes ?? null,
        is_public: false,
      });
    },

    update(id: string, patch: RowPatch<RaceRow>): Promise<RaceRow> {
      return races.update(id, patch);
    },

    /**
     * Zapisuje prognozę (przedział i środek) i dane trasy w `pacing_plan`. Szczegóły startu ustawione
     * na stronie startu (godzina, profil trasy, fueling, buty) zostają, jeśli `pacing` ich nie podaje.
     */
    async setPacing(id: string, pacing: RacePacingData, predictedTimeS?: number | null): Promise<RaceRow> {
      const prev = readPacing((await races.get(id))?.pacing_plan);
      const kept: RacePacingData = {};
      for (const key of DETAIL_KEYS) if (prev[key] !== undefined) Object.assign(kept, { [key]: prev[key] });
      return races.update(id, {
        pacing_plan: JSON.parse(JSON.stringify({ ...kept, ...pacing })) as Json,
        ...(predictedTimeS !== undefined ? { predicted_time_s: predictedTimeS === null ? null : Math.round(predictedTimeS) } : {}),
      });
    },

    /** Dopisuje szczegóły startu (godzina, trasa, fueling, buty) — reszta `pacing_plan`, w tym prognoza, zostaje. */
    async setDetails(id: string, patch: Partial<RacePacingData>): Promise<RaceRow> {
      const race = await races.get(id);
      if (!race) throw new Error("Nie ma takiego startu");
      const merged: RacePacingData = { ...readPacing(race.pacing_plan), ...patch };
      for (const key of Object.keys(patch) as (keyof RacePacingData)[]) if (patch[key] === undefined) delete merged[key];
      return races.update(id, { pacing_plan: JSON.parse(JSON.stringify(merged)) as Json });
    },

    /** Usuwa start z wynikiem; dni planu tracą powiązanie (jak w bazie). */
    async remove(id: string): Promise<void> {
      for (const r of await results.list((x) => x.race_id === id)) await results.remove(r.id);
      for (const d of await planDays.list((x) => x.race_id === id)) await planDays.update(d.id, { race_id: null });
      await races.remove(id);
    },

    async resultFor(raceId: string): Promise<RaceResultRow | null> {
      return (await results.list((r) => r.race_id === raceId && mine(r)))[0] ?? null;
    },

    async allResults(): Promise<RaceResultRow[]> {
      return results.list(mine);
    },

    /** Zapisuje albo poprawia wynik (jeden na start) i oznacza start jako ukończony. */
    async setResult(raceId: string, input: ResultInput): Promise<RaceResultRow> {
      if (!(input.officialTimeS > 0)) throw new Error("Czas oficjalny musi być dodatni");
      const existing = (await results.list((r) => r.race_id === raceId))[0];
      const fields = {
        official_time_s: Math.round(input.officialTimeS),
        place_overall: input.placeOverall ?? null,
        place_category: input.placeCategory ?? null,
        lessons: input.lessons ?? null,
        ...(input.activityId !== undefined ? { activity_id: input.activityId } : {}),
        ...(input.splits !== undefined ? { splits: input.splits } : {}),
      };
      const saved = existing
        ? await results.update(existing.id, fields)
        : await results.insert({
            user_id: LOCAL_USER_ID,
            race_id: raceId,
            activity_id: null,
            category: null,
            splits: null,
            is_public: false,
            ...fields,
          });
      await races.update(raceId, { status: "finished" });
      return saved;
    },

    /** Pary prognoza–wynik do kalibracji (calibratePredictions z core). */
    async calibrationHistory(): Promise<{ raceId: string; predicted: { fast: number; slow: number }; actualSeconds: number }[]> {
      const all = await list();
      const res = await results.list(mine);
      return all.flatMap((race) => {
        const prediction = readPacing(race.pacing_plan).prediction;
        const result = res.find((r) => r.race_id === race.id);
        return prediction && result ? [{ raceId: race.id, predicted: prediction, actualSeconds: result.official_time_s }] : [];
      });
    },

    async exportAll() {
      return { races: await races.exportAll(), race_results: await results.exportAll() };
    },

    async clear() {
      await results.clear();
      await races.clear();
    },
  };
}

export type RacesRepo = ReturnType<typeof createRacesRepo>;

export const raceKm = (race: Pick<RaceRow, "distance_m">) => race.distance_m / 1000;

/** Start → pola do pliku .ics (core `userRaceToIcsEvent`); wspólne dla web i mobile. */
export function raceIcsInput(race: RaceRow): UserRaceEventInput {
  const pacing = readPacing(race.pacing_plan);
  return {
    id: race.id,
    name: race.name,
    date: race.race_date,
    km: raceKm(race),
    location: race.location,
    notes: race.notes,
    goalTimeS: race.goal_time_s,
    predictedTimeS: race.predicted_time_s,
    startTime: pacing.startTime ?? null,
    prediction: pacing.prediction ?? null,
  };
}
