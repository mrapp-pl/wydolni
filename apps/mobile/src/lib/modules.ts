import { useEffect, useState, useSyncExternalStore } from "react";
import { effectiveModules, isModuleVisible, type AppModule } from "@wydolni/core/app-modules";
import { createModulesRepo } from "@wydolni/data/modules";
import { createModulesState } from "@wydolni/data/modules-state";
import { createProfileRepo } from "@wydolni/data/profile";
import { store } from "./data";

// Wybór modułów (bieganie, żywienie, siłownia, podopieczni). Po zalogowaniu na koncie (`profiles.modules` —
// ten sam wybór co w przeglądarce), bez konta w telefonie (klucz `wydolni:modules`, jak dotąd); repo
// `@wydolni/data/modules`. Wybór sprzed zalogowania przechodzi na konto raz. Kolejność zapisów i odczytów
// (przełącznik od razu, zapisy po kolei, zapis nie ściga się z pierwszym odczytem) pilnuje `createModulesState`
// z testami w packages/data. To preferencja menu, nie dane zdrowotne. Wyłączony moduł tylko znika z menu.
const state = createModulesState(createModulesRepo(store));

/** Zapis całego wyboru (np. z ekranu powitalnego): na ekranie od razu; błąd zapisu idzie do wołającego. */
export function saveModules(modules: readonly AppModule[]): Promise<void> {
  return state.save(modules);
}

/** Przełącza jeden moduł od bieżącego wyboru (albo od `fallback`, gdy nic nie wybrano) — bez czekania na zapis. */
export function toggleModuleChoice(module: AppModule, on: boolean, fallback: readonly AppModule[]): Promise<void> {
  return state.toggle(module, on, fallback);
}

const subscribe = (listener: () => void) => {
  const off = state.subscribe(listener);
  if (state.current() === undefined) void state.refresh();
  return off;
};

/** Wybrane moduły (null = jeszcze nie wybrano) i obowiązujące moduły (z podpowiedzią z trybu konta); `ready` po odczycie. */
export function useModules(): { chosen: AppModule[] | null; modules: AppModule[]; ready: boolean } {
  const current = useSyncExternalStore(subscribe, state.current, state.current);
  const [type, setType] = useState<Parameters<typeof effectiveModules>[1] | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    createProfileRepo(store)
      .get()
      .then(
        (profile) => alive && setType(profile?.user_type ?? null),
        () => alive && setType(null),
      );
    return () => {
      alive = false;
    };
  }, []);
  const chosen = current ?? null;
  return { chosen, modules: effectiveModules(chosen, type ?? null), ready: current !== undefined && type !== undefined };
}

/** Czy moduł jest włączony. Do czasu odczytu wyboru `false`, żeby karty modułu nie mignęły i nie zniknęły. */
export function useModuleOn(module: AppModule): { on: boolean; ready: boolean } {
  const { modules, ready } = useModules();
  return { on: ready && isModuleVisible(modules, module), ready };
}
