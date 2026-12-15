import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { athleteZones, type AthleteZones } from "@wydolni/core/athlete";
import { dayChanged, todayLocal } from "@wydolni/core/calendar";
import type { Level } from "@wydolni/core/catalog";
import { calibratePredictions } from "@wydolni/core/predict";
import { racePredictionFor } from "@wydolni/core/race-hub";
import { basisFromSource, type RaceBasis } from "@wydolni/core/race-plan";
import { createPlanRepo } from "@wydolni/data/plan";
import { flushSync } from "@/lib/sync";
import { athleteInputFromZones, createProfileRepo, readPaceZones, type ProfileRow, type ZonesRow } from "@wydolni/data/profile";
import { createRacesRepo, raceKm, readPacing, type RaceRow } from "@wydolni/data/races";
import { store } from "@/lib/data";

export const repos = {
  plan: createPlanRepo(store),
  races: createRacesRepo(store),
  profile: createProfileRepo(store),
};

/**
 * Dane ekranu z AsyncStorage; przeładowanie przy każdym wejściu na zakładkę, po `reload()`
 * i po powrocie aplikacji na pierwszy plan, gdy zmienił się dzień. Błąd wczytania daje `failed` (zamiast wiecznego ładowania).
 */
export function useLocalData<T>(load: (today: string) => Promise<T>, key = "") {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const [state, setState] = useState<{ data: T; today: string; updatedAt: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const todayRef = useRef<string | null>(null);
  // Zmiana klucza (np. tydzień) albo reload() tworzy nowy efekt fokusu, więc dane wczytują się od nowa.
  const token = `${key}:${tick}`;
  const loadedToken = useRef("");
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadedToken.current = token;
      const today = todayLocal();
      loadRef.current(today).then(
        (data) => {
          if (!alive) return;
          todayRef.current = today;
          setFailed(false);
          setRefreshFailed(false);
          setState({ data, today, updatedAt: Date.now() });
        },
        () => {
          if (alive) setFailed(true);
        },
      );
      return () => {
        alive = false;
      };
    }, [token]),
  );
  /** Pull-to-refresh: wczytuje od nowa, a przy błędzie zostawia poprzednie dane (tylko `refreshFailed`). */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    const today = todayLocal();
    await flushSync(); // pull-to-refresh also sends entries saved offline
    try {
      const data = await loadRef.current(today);
      todayRef.current = today;
      setFailed(false);
      setRefreshFailed(false);
      setState({ data, today, updatedAt: Date.now() });
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  }, []);
  const reload = useCallback(() => {
    setFailed(false);
    setTick((n) => n + 1);
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active" && dayChanged(todayRef.current)) setTick((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  return { data: state?.data ?? null, today: state?.today ?? null, failed, reload, refresh, refreshing, refreshFailed, updatedAt: state?.updatedAt ?? null };
}

export interface Athlete {
  profile: ProfileRow | null;
  zonesRow: ZonesRow | null;
  zones: AthleteZones;
  level: Level;
}

export async function loadAthlete(today: string): Promise<Athlete> {
  const [profile, zonesRow] = await Promise.all([repos.profile.get(), repos.profile.current(today)]);
  return { profile, zonesRow, zones: athleteZones(athleteInputFromZones(zonesRow) ?? {}), level: profile?.level ?? "B" };
}

/** Wynik bazowy do prognoz (jak w web: profil albo równoważny wynik 10 km z T10K). */
export function athleteBasis(zonesRow: ZonesRow | null): RaceBasis | null {
  const pace = readPaceZones(zonesRow?.pace_zones);
  if (pace.basis) return basisFromSource(pace.basis);
  return pace.t10k ? { distanceKm: 10, timeS: pace.t10k * 10 } : null;
}

export type History = { predicted: { fast: number; slow: number }; actualSeconds: number }[];

export function predictionFor(race: Pick<RaceRow, "distance_m" | "pacing_plan">, basis: RaceBasis | null, history: History) {
  const pacing = readPacing(race.pacing_plan);
  return racePredictionFor({
    basis,
    distanceKm: raceKm(race),
    history,
    ...(pacing.elevationGainM ? { elevationGainM: pacing.elevationGainM } : {}),
    coursePoints: pacing.course?.points ?? null,
  });
}

export const calibrationOf = (history: History) => calibratePredictions(history);
