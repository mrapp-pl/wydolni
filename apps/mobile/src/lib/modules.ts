import { useEffect, useState } from "react";
import { effectiveModules, normalizeModules, type AppModule } from "@wydolni/core/app-modules";
import { createModulesRepo } from "@wydolni/data/modules";
import { createProfileRepo } from "@wydolni/data/profile";
import { store } from "./data";

// Wybór modułów (bieganie, żywienie, siłownia, podopieczni). Po zalogowaniu na koncie (`profiles.modules` —
// ten sam wybór co w przeglądarce), bez konta w telefonie (klucz `wydolni:modules`, jak dotąd); repo
// `@wydolni/data/modules`. Wybór sprzed zalogowania przechodzi na konto raz. To preferencja menu, nie dane
// zdrowotne. Wyłączony moduł tylko znika z menu — dane zostają.
const listeners = new Set<() => void>();

export async function loadModules(): Promise<AppModule[] | null> {
  const repo = createModulesRepo(store);
  await repo.adoptDeviceChoice().catch(() => false);
  try {
    return normalizeModules(await repo.get());
  } catch {
    return null;
  }
}

/** Zapis na konto (po zalogowaniu) albo w telefonie. Błąd zapisu idzie do wołającego; ekran i tak czyta to, co zapisane. */
export async function saveModules(modules: readonly AppModule[]): Promise<void> {
  try {
    await createModulesRepo(store).save(modules);
  } finally {
    for (const listener of listeners) listener();
  }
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
    // Only the newest read may set state: a slow first read must not undo a choice saved after it started.
    let latest = 0;
    const load = () => {
      const id = ++latest;
      return Promise.all([loadModules(), createProfileRepo(store).get().catch(() => null)]).then(([chosen, profile]) => {
        if (alive && id === latest) setState({ chosen, type: profile?.user_type ?? null, ready: true });
      });
    };
    void load();
    listeners.add(load);
    return () => {
      alive = false;
      listeners.delete(load);
    };
  }, []);
  return { chosen: state.chosen, modules: effectiveModules(state.chosen, state.type), ready: state.ready };
}
