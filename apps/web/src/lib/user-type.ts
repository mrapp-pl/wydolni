"use client";

import { useSyncExternalStore } from "react";
import { userTypeFrom } from "@wydolni/data/goals";
import { createProfileRepo, type UserType } from "@wydolni/data/profile";
import { getStore } from "./data";

// Tryb aplikacji (bieganie / lifestyle / oba) z profilu — od niego zależą menu i pulpit.
// Źródłem prawdy jest profil; w localStorage trzymamy tylko podpowiedź (jak motyw), żeby po odświeżeniu
// menu nie mrugało między wersjami, zanim profil się wczyta. To nie są dane osobowe ani dane o zdrowiu.
// Klucz ma prefiks `wydolni:`, więc „Usuń wszystkie dane” czyści też tę podpowiedź (jak motyw).

const HINT_KEY = "wydolni:userType";
const DEFAULT: UserType = "both";

let current: UserType | null = null;
let loading = false;
const listeners = new Set<() => void>();

const isUserType = (value: unknown): value is UserType => value === "runner" || value === "lifestyle" || value === "both";

function readHint(): UserType | null {
  try {
    const value = window.localStorage.getItem(HINT_KEY);
    return isUserType(value) ? value : null;
  } catch {
    return null;
  }
}

function publish(type: UserType) {
  current = type;
  try {
    window.localStorage.setItem(HINT_KEY, type);
  } catch {
    // tryb prywatny / brak miejsca — podpowiedź nie jest konieczna
  }
  for (const listener of listeners) listener();
}

/** Wczytuje tryb z profilu (po starcie i po zmianie konta). */
export function refreshUserType(): void {
  if (typeof window === "undefined" || loading) return;
  loading = true;
  createProfileRepo(getStore())
    .get()
    .then(
      (profile) => publish(userTypeFrom(profile)),
      () => undefined,
    )
    .finally(() => {
      loading = false;
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (current === null) {
    current = readHint();
    refreshUserType();
  }
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => current ?? DEFAULT;
const serverSnapshot = () => DEFAULT;

/** Tryb aplikacji; do czasu wczytania profilu — ostatnio znany, a przy pierwszym wejściu „oba”. */
export function useUserType(): UserType {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** Zapis trybu w profilu; menu i pulpit przełączają się od razu. */
export async function saveUserType(type: UserType): Promise<void> {
  await createProfileRepo(getStore()).save({ userType: type });
  publish(type);
}
