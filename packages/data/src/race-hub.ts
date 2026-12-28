// „Mój start”: wszystkie dane jednego startu z magazynu lokalnego w jednym odczycie (web i mobile).
// Moduły czytane tylko do odczytu: plan, dziennik (aktywność z dnia startu i jej strumień), buty, regeneracja (waga).

import type { ActivitySample } from "@wydolni/core/activity-model";
import { addDays } from "@wydolni/core/calendar";
import type { FuelProduct } from "@wydolni/core/fueling";
import type { LongRunInput } from "@wydolni/core/long-run-readiness";
import { matchRaceActivity, raceBlockStart, RACE_BLOCK_WEEKS } from "@wydolni/core/race-hub";
import { raceKeySessions, type RaceKeySessions } from "@wydolni/core/race-key-sessions";
import { summarizeShoes, type ShoeSummary } from "@wydolni/core/shoes";
import { createActivitiesRepo, type ActivityRow } from "./activities";
import type { CollectionOptions } from "./collection";
import { createConsentsRepo } from "./consents";
import { createFuelRepo, type FuelProductRow } from "./fuel";
import { createPlanRepo, planDayEntry, type ExecutedDay, type PlanDayRow } from "./plan";
import { createRacesRepo, raceKm, readPacing, type RacePacingData, type RaceResultRow, type RaceRow } from "./races";
import { loadShoesForJournal, type Shoe } from "./shoes";
import type { KeyValueStore } from "./store";
import { createWellnessRepo } from "./wellness";

export interface RaceHubData {
  race: RaceRow;
  pacing: RacePacingData;
  result: RaceResultRow | null;
  /** wszystkie starty (poprzedni start A/B, lekcje) */
  races: RaceRow[];
  results: RaceResultRow[];
  history: { predicted: { fast: number; slow: number }; actualSeconds: number }[];
  /** produkty domyślne + własne */
  products: FuelProduct[];
  ownProducts: FuelProductRow[];
  /** null = moduł butów nieużywany; przebieg z dziennika */
  shoes: (Shoe & { summary: ShoeSummary })[] | null;
  /** dni planu w oknie bloku (16 tyg. przed startem → dzień startu) */
  planDays: PlanDayRow[];
  /** biegi z dziennika w oknie bloku, zsumowane po dniu (blok zawęża je do swoich dni) */
  executed: ExecutedDay[];
  /** poprzedni start A/B przed tym startem (granica bloku) */
  previousRaceDate: string | null;
  /** aktywność z dnia startu dopasowana po dystansie (albo zapisana przy wyniku) */
  activity: ActivityRow | null;
  samples: ActivitySample[] | null;
  /** ostatnia masa ciała z regeneracji (do fuelingu), jeśli wpisana w ostatnich 60 dniach */
  latestWeightKg: number | null;
  /** noce z ostatnich 60 dni (dzień przebudzenia) do `raceWeekSleep`; puste bez zgody na dane o zdrowiu */
  sleepNights: { day: string; sleepHours: number }[];
  /** biegi z ostatnich 6 tygodni (wejście dla `longRunReadiness`; filtrowanie długich i Stravy robi core) */
  recentRuns: (LongRunInput & { rpe?: number | null })[];
  /** lekcje z wcześniejszych startów (najnowsze pierwsze) */
  lessons: { raceId: string; name: string; date: string; text: string }[];
}

/** Okno bloku treningowego przed startem (tygodnie) — dla przeszłych dni; przyszłe dni planu wchodzą zawsze. */
export const BLOCK_WINDOW_WEEKS = RACE_BLOCK_WEEKS;

/** "Key sessions before the start" of a loaded race. Plan rows go through `planDayEntry`: core reads the unit code, not the row's catalogue id. */
export function raceHubKeySessions(hub: Pick<RaceHubData, "race" | "recentRuns" | "planDays">, today: string): RaceKeySessions | null {
  return raceKeySessions({
    raceDate: hub.race.race_date,
    today,
    runs: hub.recentRuns,
    planDays: hub.planDays.map((d) => ({ ...planDayEntry(d), day: d.day })),
  });
}

export async function loadRaceHub(store: KeyValueStore, raceId: string, today: string, options: CollectionOptions = {}): Promise<RaceHubData | null> {
  const racesRepo = createRacesRepo(store, options);
  const race = await racesRepo.get(raceId);
  if (!race) return null;
  const plan = createPlanRepo(store, options);
  const activities = createActivitiesRepo(store, options);
  const fuel = createFuelRepo(store, options);
  const wellness = createWellnessRepo(store, options);
  const from = raceBlockStart(race.race_date, today, BLOCK_WINDOW_WEEKS);

  const [races, results, history, products, ownProducts, shoes, planDays, executed, allActivities, weights, healthGranted] = await Promise.all([
    racesRepo.list(),
    racesRepo.allResults(),
    racesRepo.calibrationHistory(),
    fuel.all(),
    fuel.list(),
    loadShoesForJournal(store, options),
    plan.listRange(from, race.race_date),
    plan.executed(from, addDays(race.race_date, -1)),
    activities.list(),
    wellness.range(addDays(today, -60), today),
    createConsentsRepo(store).isGranted("health_data"),
  ]);
  const result = results.find((r) => r.race_id === race.id) ?? null;
  const previousRaceDate =
    races
      .filter((r) => r.id !== race.id && r.race_date < race.race_date && (r.priority === "A" || r.priority === "B") && r.status !== "dns")
      .map((r) => r.race_date)
      .at(-1) ?? null;

  const linked = result?.activity_id ? (allActivities.find((a) => a.id === result.activity_id) ?? null) : null;
  const activity = linked ?? matchRaceActivity(allActivities, race.race_date, raceKm(race));
  const stream = activity ? await activities.getStream(activity.id) : null;
  const latest = [...weights].reverse().find((w) => w.weight_kg !== null && w.weight_kg > 0);

  const lessons = races
    .filter((r) => r.id !== race.id && r.race_date <= race.race_date)
    .flatMap((r) => {
      const text = results.find((x) => x.race_id === r.id)?.lessons?.trim();
      return text ? [{ raceId: r.id, name: r.name, date: r.race_date, text }] : [];
    })
    .reverse();

  return {
    race,
    pacing: readPacing(race.pacing_plan),
    result,
    races,
    results,
    history,
    products,
    ownProducts,
    shoes: shoes ? summarizeShoes(shoes, allActivities) : null,
    planDays,
    executed,
    previousRaceDate,
    activity,
    samples: stream?.samples ?? null,
    latestWeightKg: latest?.weight_kg ?? null,
    sleepNights: healthGranted ? weights.flatMap((w) => (w.sleep_minutes ? [{ day: w.day, sleepHours: w.sleep_minutes / 60 }] : [])) : [],
    recentRuns: allActivities.flatMap((a) =>
      a.distance_m && a.duration_s
        ? [{ date: a.local_date, distanceKm: a.distance_m / 1000, durationS: a.duration_s, elapsedS: a.elapsed_s, sport: a.sport, source: a.source, elevationGainM: a.elevation_gain_m, rpe: a.rpe }]
        : [],
    ),
    lessons,
  };
}
