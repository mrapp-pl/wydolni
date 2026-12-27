"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createActivitiesRepo, type ActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { loadShoesForJournal, type Shoe } from "@wydolni/data/shoes";
import type { KeyValueStore } from "@wydolni/data";
import { getStore } from "@/lib/data";

/** Repozytorium dziennika: magazyn panelu (urządzenie / konto) albo podany magazyn (np. podopiecznego trenera, tylko odczyt). */
export function useActivitiesRepo(store?: KeyValueStore) {
  return useMemo(() => createActivitiesRepo(store ?? getStore()), [store]);
}

/** Lista aktywności od najnowszej; null = jeszcze wczytujemy. */
export function useActivities() {
  const repo = useActivitiesRepo();
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    repo.list().then(
      (list) => {
        if (alive) {
          setRows(list);
          setLoadedAt(Date.now());
        }
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, version]);
  const reload = useCallback(() => {
    setError(false);
    setVersion((v) => v + 1);
  }, []);
  return { repo, rows, loadedAt, error, reload };
}

/**
 * Buty do pola „Buty” w dzienniku i historia treningów do podpowiedzi pary.
 * `shoes` = null, gdy modułu butów nie ma w magazynie (pole ukryte) albo jeszcze wczytujemy.
 */
export function useJournalShoes(repo: ActivitiesRepo, version = 0, off = false) {
  const [state, setState] = useState<{ shoes: Shoe[] | null; history: ActivityRow[] }>({ shoes: null, history: [] });
  useEffect(() => {
    // Podgląd trenera: buty sportowca nie są udostępniane, więc nie czytamy żadnych.
    if (off) return;
    let alive = true;
    void Promise.all([loadShoesForJournal(getStore()), repo.list()]).then(([shoes, history]) => {
      if (alive) setState({ shoes, history });
    });
    return () => {
      alive = false;
    };
  }, [repo, version, off]);
  return state;
}
