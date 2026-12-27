"use client";

import { useSyncExternalStore } from "react";
import { normalizeModules, type AppModule } from "@wydolni/core/app-modules";
import { createModulesRepo, MODULES_KEY } from "@wydolni/data/modules";
import { createModulesState, type ModulesState } from "@wydolni/data/modules-state";
import { getStore } from "./data";

// Wybór modułów (bieganie, żywienie, siłownia, podopieczni). Po zalogowaniu źródłem prawdy jest konto
// (`profiles.modules`), bez konta — ta przeglądarka (repo `@wydolni/data/modules`). Kolejność zapisów, odczytów
// i jednorazowego przeniesienia wyboru z urządzenia na konto pilnuje `createModulesState` (testy w data).
// W localStorage trzymamy tylko podpowiedź (jak przy trybie konta), żeby po odświeżeniu menu nie mrugało,
// zanim konto się wczyta. To preferencja menu, nie dane zdrowotne; prefiks `wydolni:` — „Usuń wszystkie dane”
// czyści też ją. Wyłączony moduł tylko znika z menu — dane zostają. null = jeszcze nie wybrano.

const HINT_KEY = "wydolni:modulesHint";

let state: ModulesState | null = null;
let listening = 0;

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

function writeHint(modules: AppModule[] | null | undefined): void {
  if (modules === undefined) return;
  try {
    if (modules === null) window.localStorage.removeItem(HINT_KEY);
    else window.localStorage.setItem(HINT_KEY, JSON.stringify(modules));
  } catch {
    // brak miejsca / tryb prywatny — podpowiedź nie jest konieczna
  }
}

function modulesState(): ModulesState {
  if (state) return state;
  const created = createModulesState(createModulesRepo(getStore()));
  created.subscribe(() => writeHint(created.current()));
  state = created;
  return created;
}

/** Wczytuje wybór (konto albo urządzenie); po zalogowaniu najpierw przenosi wybór z urządzenia na konto. */
export function refreshModules(): void {
  if (typeof window === "undefined") return;
  void modulesState().refresh();
}

/** Zapis wyboru: menu przełącza się od razu, zapisy idą po kolei na konto (po zalogowaniu) albo do przeglądarki. */
export function saveModules(modules: readonly AppModule[]): Promise<void> {
  return modulesState().save(modules);
}

/** Przełącza jeden moduł od bieżącego wyboru (albo od `fallback`, gdy nic nie wybrano) — bez czekania na render. */
export function toggleModuleChoice(module: AppModule, on: boolean, fallback: readonly AppModule[]): Promise<void> {
  return modulesState().toggle(module, on, fallback);
}

function onStorage(event: StorageEvent) {
  // Zmiana w innej karcie (zapis albo „Usuń wszystkie dane”).
  if (event.key === null || event.key === HINT_KEY || event.key === MODULES_KEY) refreshModules();
}

function subscribe(listener: () => void) {
  const s = modulesState();
  const off = s.subscribe(listener);
  if (s.current() === undefined) {
    s.prime(readHint());
    refreshModules();
  }
  if (listening++ === 0) window.addEventListener("storage", onStorage);
  return () => {
    off();
    if (--listening === 0) window.removeEventListener("storage", onStorage);
  };
}

const snapshot = () => (state ? (state.current() ?? null) : null);
const serverSnapshot = () => null;

/** Wybrane moduły albo null (bez wyboru — menu według trybu konta). Na serwerze zawsze null. */
export function useModules(): AppModule[] | null {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

const noSubscribe = () => () => {};

/**
 * False on the server and during hydration, true once the browser choice can be read. Lets a screen tell
 * "not read yet" (show loading) apart from "never chosen" (`useModules()` is null in both cases).
 */
export function useModulesReady(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}
