"use client";

import { useSyncExternalStore } from "react";
import { normalizeModules, type AppModule } from "@wydolni/core";
import { createModulesRepo, MODULES_KEY } from "@wydolni/data/modules";
import { getStore } from "./data";

// Wybór modułów (bieganie, żywienie, siłownia, podopieczni). Po zalogowaniu źródłem prawdy jest konto
// (`profiles.modules`, ten sam wybór widzi telefon), bez konta — ta przeglądarka (repo `@wydolni/data/modules`).
// Wybór zrobiony przed zalogowaniem przechodzi na konto raz (wybór na koncie ma pierwszeństwo).
// W localStorage trzymamy tylko podpowiedź (jak przy trybie konta), żeby po odświeżeniu menu nie mrugało,
// zanim konto się wczyta. To preferencja menu, nie dane zdrowotne; prefiks `wydolni:` — „Usuń wszystkie dane”
// czyści też ją. Wyłączony moduł tylko znika z menu — dane zostają. null = jeszcze nie wybrano.

const HINT_KEY = "wydolni:modulesHint";

/** undefined = jeszcze nie czytano (pierwszy subskrybent czyta podpowiedź i wczytuje wybór z repo). */
let current: AppModule[] | null | undefined;
let loading = false;
/** Bumped by every save; a load that started before the latest save must not overwrite it on screen. */
let saveGen = 0;
const listeners = new Set<() => void>();

function parse(raw: string | null): AppModule[] | null {
  if (!raw) return null;
  try {
    return normalizeModules(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Podpowiedź z ostatniego odczytu; dla wyboru sprzed tej zmiany — dotychczasowy klucz urządzenia. */
function readHint(): AppModule[] | null {
  try {
    return parse(window.localStorage.getItem(HINT_KEY)) ?? parse(window.localStorage.getItem(MODULES_KEY));
  } catch {
    return null; // tryb prywatny — traktuj jak brak wyboru
  }
}

function publish(modules: AppModule[] | null): void {
  current = modules;
  try {
    if (modules === null) window.localStorage.removeItem(HINT_KEY);
    else window.localStorage.setItem(HINT_KEY, JSON.stringify(modules));
  } catch {
    // brak miejsca / tryb prywatny — podpowiedź nie jest konieczna
  }
  for (const listener of listeners) listener();
}

/** Wczytuje wybór (konto albo urządzenie); po zalogowaniu najpierw przenosi wybór z urządzenia na konto. */
export function refreshModules(): void {
  if (typeof window === "undefined" || loading) return;
  loading = true;
  const gen = saveGen;
  const repo = createModulesRepo(getStore());
  repo
    .adoptDeviceChoice()
    .catch(() => false)
    .then(() => repo.get())
    .then(
      (modules) => {
        if (gen === saveGen) publish(modules);
      },
      () => undefined,
    )
    .finally(() => {
      loading = false;
    });
}

/** Zapis wyboru: menu przełącza się od razu, zapis idzie na konto (po zalogowaniu) albo do przeglądarki. */
export async function saveModules(modules: readonly AppModule[]): Promise<void> {
  const clean = normalizeModules([...modules]) ?? [];
  saveGen += 1;
  publish(clean);
  try {
    await createModulesRepo(getStore()).save(clean);
  } catch (error) {
    loading = false; // odczyt sprzed zapisu i tak zostanie pominięty — czytamy od nowa
    refreshModules(); // menu wraca do tego, co naprawdę jest zapisane
    throw error;
  }
}

function onStorage(event: StorageEvent) {
  // Zmiana w innej karcie (zapis albo „Usuń wszystkie dane”).
  if (event.key === null || event.key === HINT_KEY || event.key === MODULES_KEY) refreshModules();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (current === undefined) {
    current = readHint();
    refreshModules();
  }
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

const snapshot = () => current ?? null;
const serverSnapshot = () => null;

/** Wybrane moduły albo null (bez wyboru — menu według trybu konta). Na serwerze zawsze null. */
export function useModules(): AppModule[] | null {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
