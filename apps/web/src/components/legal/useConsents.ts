"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ConsentPurpose } from "@wydolni/core/legal-documents";
import { createConsentsRepo, deleteConsentData, withdrawConsent, type ConsentStates } from "@wydolni/data/consents";
import { t } from "@wydolni/ui-tokens/i18n";
import { getStore } from "@/lib/data";

// Stan zgód wspólny dla Ustawień i ConsentGate: po każdej zmianie powiadamiamy wszystkie komponenty na stronie,
// a inne karty dostają zdarzenie `storage` (klucz kolekcji `…:consents`).
const listeners = new Set<() => void>();

/** Odśwież stan zgód we wszystkich komponentach (np. po „Usuń wszystkie dane”). */
export function notifyConsentsChanged(): void {
  listeners.forEach((listener) => listener());
}

/** Powiadamiaj o zmianie zgód (np. karta przeniesienia danych przelicza, co czeka na zgodę). Zwraca wypisanie. */
export function onConsentsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Treść zgody pokazana Użytkownikowi — ta sama trafia do hasha dowodu (`text_hash`). */
export const consentText = (purpose: ConsentPurpose) => t(`legal.consents.${purpose}.text`);

export interface Consents {
  states: ConsentStates | null;
  onAccount: boolean;
  grant(purpose: ConsentPurpose): Promise<void>;
  withdraw(purpose: ConsentPurpose): ReturnType<typeof withdrawConsent>;
  deleteData(purpose: ConsentPurpose): ReturnType<typeof deleteConsentData>;
}

const SharedConsents = createContext<Consents | null>(null);

/**
 * Hands the consents a screen has already read to everything below it, so its gates open together with the content
 * instead of each reading the consents again and pushing the page down one by one.
 */
export const ConsentsProvider = SharedConsents.Provider;

/** Consents from the nearest `ConsentsProvider`; without one, this component reads and watches them itself. */
export function useConsents(): Consents {
  const shared = useContext(SharedConsents);
  const own = useOwnConsents(shared === null);
  return shared ?? own;
}

function useOwnConsents(active: boolean): Consents {
  const [states, setStates] = useState<ConsentStates | null>(null);
  // Zgody idą za kontem: zalogowany → konto (record_consent), bez konta → to urządzenie.
  const [onAccount, setOnAccount] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!active) return;
    const listener = () => setTick((n) => n + 1);
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.endsWith(":consents")) listener();
    };
    listeners.add(listener);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const repo = createConsentsRepo(getStore());
    Promise.all([repo.states(), repo.onAccount()]).then(
      ([next, account]) => {
        if (!alive) return;
        setStates(next);
        setOnAccount(account);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [active, tick]);

  const grant = useCallback(async (purpose: ConsentPurpose) => {
    await createConsentsRepo(getStore()).grant(purpose, { text: consentText(purpose), channel: "web" });
    notifyConsentsChanged();
  }, []);

  /** Na koncie wycofanie od razu usuwa dane objęte zgodą (`withdrawConsent`, wynik z `deleteFailed`). */
  const withdraw = useCallback(async (purpose: ConsentPurpose) => {
    const result = await withdrawConsent(getStore(), purpose, { text: consentText(purpose), channel: "web" });
    notifyConsentsChanged();
    return result;
  }, []);

  const deleteData = useCallback(async (purpose: ConsentPurpose) => {
    const removed = await deleteConsentData(getStore(), purpose);
    notifyConsentsChanged();
    return removed;
  }, []);

  return useMemo(() => ({ states, onAccount, grant, withdraw, deleteData }), [states, onAccount, grant, withdraw, deleteData]);
}
