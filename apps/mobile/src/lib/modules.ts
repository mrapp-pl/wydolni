import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { effectiveModules, isModuleVisible, normalizeModules, type AppModule } from "@wydolni/core/app-modules";
import { createProfileRepo } from "@wydolni/data/profile";
import { store } from "./data";

// Wybór modułów (bieganie, żywienie, siłownia, podopieczni). Do czasu migracji z `profiles.modules`
// (zgłoszenie #2006, decyzja właściciela) trzymany lokalnie w telefonie; to preferencja menu, nie dane zdrowotne.
// Klucz jak w przeglądarce (`wydolni:modules`). Wyłączony moduł tylko znika z menu — dane zostają.
const KEY = "wydolni:modules";
const listeners = new Set<() => void>();

export async function loadModules(): Promise<AppModule[] | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? normalizeModules(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export async function saveModules(modules: readonly AppModule[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(modules));
  } catch {
    // brak miejsca — wybór obowiązuje do zamknięcia aplikacji
  }
  for (const listener of listeners) listener();
}

/** Wybrane moduły (null = jeszcze nie wybrano) i obowiązujące moduły (z podpowiedzią z trybu konta); `ready` po odczycie. */
export function useModules(): { chosen: AppModule[] | null; modules: AppModule[]; ready: boolean } {
  const [state, setState] = useState<{ chosen: AppModule[] | null; type: Parameters<typeof effectiveModules>[1]; ready: boolean }>({
    chosen: null,
    type: null,
    ready: false,
  });
  useEffect(() => {
    let alive = true;
    const load = () =>
      Promise.all([loadModules(), createProfileRepo(store).get().catch(() => null)]).then(([chosen, profile]) => {
        if (alive) setState({ chosen, type: profile?.user_type ?? null, ready: true });
      });
    void load();
    listeners.add(load);
    return () => {
      alive = false;
      listeners.delete(load);
    };
  }, []);
  return { chosen: state.chosen, modules: effectiveModules(state.chosen, state.type), ready: state.ready };
}

/** Czy moduł jest włączony. Do czasu odczytu wyboru `false`, żeby karty modułu nie mignęły i nie zniknęły. */
export function useModuleOn(module: AppModule): { on: boolean; ready: boolean } {
  const { modules, ready } = useModules();
  return { on: ready && isModuleVisible(modules, module), ready };
}
