import { useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { effectiveModules, normalizeModules, type AppModule } from "@wydolni/core/app-modules";
import { createProfileRepo } from "@wydolni/data/profile";
import { userTypeFrom } from "@wydolni/data/goals";
import { store } from "./data";

// Wybór modułów na telefonie (bieganie, żywienie, siłownia, podopieczni). Do czasu migracji z `profiles.modules`
// (zgłoszenie #2006, decyzja właściciela) trzymany w telefonie pod kluczem `wydolni:modules` (jak na web), więc
// „Usuń wszystkie dane” czyści też ten klucz. To preferencja menu, nie dane zdrowotne; wyłączenie niczego nie kasuje.

const KEY = "wydolni:modules";
const listeners = new Set<() => void>();
type State = { loaded: boolean; chosen: AppModule[] | null; type: ReturnType<typeof userTypeFrom> };
let state: State = { loaded: false, chosen: null, type: "both" };
let loading = false;

const publish = (next: State) => {
  state = next;
  for (const listener of listeners) listener();
};

/** Wczytuje wybór i tryb konta z telefonu (start aplikacji, zmiana konta). */
export async function refreshModules(): Promise<void> {
  if (loading) return;
  loading = true;
  try {
    let chosen: AppModule[] | null = null;
    try {
      const raw = await AsyncStorage.getItem(KEY);
      chosen = raw ? normalizeModules(JSON.parse(raw)) : null;
    } catch {
      chosen = null;
    }
    let type = state.type;
    try {
      type = userTypeFrom(await createProfileRepo(store).get());
    } catch {
      // bez profilu menu wg domyślnego trybu
    }
    publish({ loaded: true, chosen, type });
  } finally {
    loading = false;
  }
}

export async function saveModules(modules: readonly AppModule[]): Promise<void> {
  publish({ ...state, chosen: [...modules] });
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(modules));
  } catch {
    // brak miejsca — wybór obowiązuje do zamknięcia aplikacji
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Moduły w użyciu (jawny wybór albo domyślne z trybu konta); do wczytania wybór = domyślne dla „oba”. */
export function useModules(): { modules: AppModule[]; chosen: boolean; loaded: boolean } {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    if (!state.loaded) void refreshModules();
  }, []);
  const modules = effectiveModules(snapshot.chosen, snapshot.type);
  return { modules, chosen: snapshot.chosen !== null, loaded: snapshot.loaded };
}
