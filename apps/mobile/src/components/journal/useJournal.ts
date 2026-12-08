import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { createActivitiesRepo, loadActivityList, type ActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { loadShoesForJournal, type Shoe } from "@wydolni/data/shoes";
import { store } from "@/lib/data";

const journalListeners = new Set<() => void>();

/** Dziennik zmienił się poza ekranem listy (np. cofnięcie usunięcia z toastu) — lista wczytuje się ponownie. */
export function notifyJournalChanged() {
  for (const listener of journalListeners) listener();
}

/** Repozytorium dziennika na AsyncStorage (tryb lokalny). */
export function useActivitiesRepo() {
  return useMemo(() => createActivitiesRepo(store), []);
}

/** Lista aktywności od najnowszej; odświeża się po powrocie na ekran (np. po usunięciu w szczegółach). */
export function useActivities() {
  const repo = useActivitiesRepo();
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const load = useCallback(
    async (isAlive: () => boolean) => {
      const list = await loadActivityList(repo);
      if (!isAlive()) return;
      setRows(list);
      setFailed(list === null);
      if (list !== null) {
        setRefreshFailed(false);
        setUpdatedAt(Date.now());
      }
    },
    [repo],
  );
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void load(() => alive);
      return () => {
        alive = false;
      };
    }, [load]),
  );
  const reload = useCallback(() => {
    void load(() => true);
  }, [load]);
  useEffect(() => {
    journalListeners.add(reload);
    return () => {
      journalListeners.delete(reload);
    };
  }, [reload]);
  /** Ponowienie po błędzie: wraca do stanu wczytywania, żeby ekran nie pokazywał starego komunikatu. */
  const retry = useCallback(() => {
    setFailed(false);
    reload();
  }, [reload]);
  /** Pull-to-refresh: przy błędzie zostawia poprzednią listę (tylko `refreshFailed`), nie zrzuca ekranu do stanu błędu. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const list = await loadActivityList(repo);
      if (list === null) {
        setRefreshFailed(true);
      } else {
        setRows(list);
        setFailed(false);
        setRefreshFailed(false);
        setUpdatedAt(Date.now());
      }
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  }, [repo]);
  return { repo, rows, failed, reload, retry, refresh, refreshing, refreshFailed, updatedAt };
}

/**
 * Buty do pola „Buty” w dzienniku i historia treningów do podpowiedzi pary (odświeżane po powrocie na ekran).
 * `shoes` = null, gdy modułu butów nie ma w magazynie (pole ukryte) albo jeszcze wczytujemy.
 */
export function useJournalShoes(repo: ActivitiesRepo) {
  const [state, setState] = useState<{ shoes: Shoe[] | null; history: ActivityRow[] }>({ shoes: null, history: [] });
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void Promise.all([loadShoesForJournal(store), repo.list()])
        .then(([shoes, history]) => {
          if (alive) setState({ shoes, history });
        })
        .catch(() => {
          // Keep the previous state: the screen stays usable and the shoes field keeps its last value.
        });
      return () => {
        alive = false;
      };
    }, [repo]),
  );
  return state;
}
