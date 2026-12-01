import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { createActivitiesRepo, type ActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { loadShoesForJournal, type Shoe } from "@wydolni/data/shoes";
import { store } from "@/lib/data";

/** Repozytorium dziennika na AsyncStorage (tryb lokalny). */
export function useActivitiesRepo() {
  return useMemo(() => createActivitiesRepo(store), []);
}

/** Lista aktywności od najnowszej; odświeża się po powrocie na ekran (np. po usunięciu w szczegółach). */
export function useActivities() {
  const repo = useActivitiesRepo();
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void repo.list().then((list) => {
        if (alive) setRows(list);
      });
      return () => {
        alive = false;
      };
    }, [repo]),
  );
  const reload = useCallback(() => {
    void repo.list().then(setRows);
  }, [repo]);
  return { repo, rows, reload };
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
      void Promise.all([loadShoesForJournal(store), repo.list()]).then(([shoes, history]) => {
        if (alive) setState({ shoes, history });
      });
      return () => {
        alive = false;
      };
    }, [repo]),
  );
  return state;
}
