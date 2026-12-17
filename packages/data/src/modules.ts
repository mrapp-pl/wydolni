// Wybór modułów aplikacji (bieganie, żywienie, siłownia, podopieczni): na koncie w `profiles.modules`,
// bez konta w urządzeniu (klucz `wydolni:modules`, ten sam co dotąd). To preferencja menu, nie dane zdrowotne;
// wyłączenie modułu tylko chowa pozycje menu (docs/plans/strength-training.md §5). `null` = jeszcze nie wybrano
// (wołający wylicza domyślne z `defaultModules`).

import { normalizeModules, type AppModule } from "@wydolni/core/app-modules";
import type { CollectionOptions } from "./collection";
import { createProfileRepo } from "./profile";
import { activeBackend } from "./remote";
import type { KeyValueStore } from "./store";

export const MODULES_KEY = "wydolni:modules";

async function readDevice(store: KeyValueStore): Promise<AppModule[] | null> {
  const raw = await store.getItem(MODULES_KEY);
  if (raw === null) return null;
  try {
    return normalizeModules(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function createModulesRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const profile = createProfileRepo(store, options);

  /** Wybór: z profilu, gdy ktoś jest zalogowany (i profil ma wybór), inaczej z urządzenia. */
  async function get(): Promise<AppModule[] | null> {
    if (await activeBackend(store)) {
      const fromAccount = normalizeModules((await profile.get())?.modules);
      if (fromAccount !== null) return fromAccount;
    }
    return readDevice(store);
  }

  return {
    get,

    /** Zapis: na konto po zalogowaniu (urządzenie zostaje czyste), bez konta do urządzenia. */
    async save(modules: readonly AppModule[]): Promise<AppModule[]> {
      const clean = normalizeModules([...modules]) ?? [];
      if (await activeBackend(store)) {
        await profile.save({ modules: clean });
        await store.removeItem(MODULES_KEY);
      } else {
        await store.setItem(MODULES_KEY, JSON.stringify(clean));
      }
      return clean;
    },

    /**
     * Po zalogowaniu przenosi wybór z urządzenia do profilu — raz i tylko wtedy, gdy profil nie ma jeszcze wyboru
     * (wybór na koncie ma pierwszeństwo). Zwraca, czy coś przeniesiono.
     */
    async adoptDeviceChoice(): Promise<boolean> {
      if (!(await activeBackend(store))) return false;
      const local = await readDevice(store);
      if (local === null) return false;
      if (normalizeModules((await profile.get())?.modules) === null) await profile.save({ modules: local });
      await store.removeItem(MODULES_KEY);
      return true;
    },
  };
}

export type ModulesRepo = ReturnType<typeof createModulesRepo>;
