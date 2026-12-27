"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { athleteZones, type AthleteZones } from "@wydolni/core/athlete";
import { todayLocal } from "@wydolni/core/calendar";
import type { Level } from "@wydolni/core/catalog";
import { createPlanRepo } from "@wydolni/data/plan";
import { athleteInputFromZones, createProfileRepo, type ProfileRow, type ZonesRow } from "@wydolni/data/profile";
import { createRacesRepo } from "@wydolni/data/races";
import { getStore } from "@/lib/data";

type Repos = {
  plan: ReturnType<typeof createPlanRepo>;
  races: ReturnType<typeof createRacesRepo>;
  profile: ReturnType<typeof createProfileRepo>;
};

let cached: Repos | null = null;

/** Repozytoria trybu lokalnego (localStorage). Tylko w komponentach klienckich, po zamontowaniu. */
export function repos(): Repos {
  if (cached) return cached;
  const store = getStore();
  cached = { plan: createPlanRepo(store), races: createRacesRepo(store), profile: createProfileRepo(store) };
  return cached;
}

/**
 * Dane ekranu z magazynu lokalnego, ładowane po zamontowaniu (na serwerze nie ma localStorage ani „dziś”
 * użytkownika). `key` przeładowuje dane po zmianie (np. tydzień), `reload()` po zapisie.
 */
export function useLocalData<T>(load: (today: string) => Promise<T>, key = "") {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const [state, setState] = useState<{ data: T; today: string; loadedAt: number } | null>(null);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    const today = todayLocal();
    loadRef.current(today).then(
      (data) => {
        if (alive) setState({ data, today, loadedAt: Date.now() });
      },
      () => {
        // uszkodzone dane lokalne — ekran pokazuje komunikat i „Spróbuj ponownie” zamiast się wywrócić
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [key, tick]);
  const reload = useCallback(() => {
    setError(false);
    setTick((n) => n + 1);
  }, []);
  return { data: state?.data ?? null, today: state?.today ?? null, loadedAt: state?.loadedAt ?? null, error, reload };
}

export interface Athlete {
  profile: ProfileRow | null;
  zonesRow: ZonesRow | null;
  zones: AthleteZones;
  level: Level;
}

/** Profil i obowiązujące strefy (tempa i tętno) na dany dzień; trener podaje repozytorium profilu podopiecznego. */
export async function loadAthlete(today: string, profile: Repos["profile"] = repos().profile): Promise<Athlete> {
  const [row, zonesRow] = await Promise.all([profile.get(), profile.current(today)]);
  const input = athleteInputFromZones(zonesRow);
  return {
    profile: row,
    zonesRow,
    zones: athleteZones(input ?? {}),
    level: row?.level ?? "B",
  };
}
