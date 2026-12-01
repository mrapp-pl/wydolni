import { useCallback, useEffect } from "react";
import type { ConsentPurpose } from "@wydolni/core/legal-documents";
import { createConsentsRepo, deleteConsentData, withdrawConsent } from "@wydolni/data/consents";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { store } from "@/lib/data";
import { consentChannel } from "@/lib/legal";

// Stan zgód: przeładowanie przy wejściu na ekran (useLocalData) i po każdej zmianie w dowolnym komponencie.
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Treść zgody pokazana Użytkownikowi — ta sama trafia do hasha dowodu (`text_hash`). */
export const consentText = (purpose: ConsentPurpose) => t(`legal.consents.${purpose}.text`);

const repo = () => createConsentsRepo(store);

export function useConsents() {
  // Zgody idą za kontem: zalogowany → konto (record_consent), bez konta → ten telefon.
  const { data, reload } = useLocalData(async () => {
    const [states, onAccount] = await Promise.all([repo().states(), repo().onAccount()]);
    return { states, onAccount };
  });

  useEffect(() => {
    listeners.add(reload);
    return () => {
      listeners.delete(reload);
    };
  }, [reload]);

  const grant = useCallback(async (purpose: ConsentPurpose) => {
    await repo().grant(purpose, { text: consentText(purpose), channel: consentChannel() });
    notify();
  }, []);

  /** Na koncie wycofanie od razu usuwa dane objęte zgodą (`withdrawConsent`, wynik z `deleteFailed`). */
  const withdraw = useCallback(async (purpose: ConsentPurpose) => {
    const result = await withdrawConsent(store, purpose, { text: consentText(purpose), channel: consentChannel() });
    notify();
    return result;
  }, []);

  const deleteData = useCallback(async (purpose: ConsentPurpose) => {
    const removed = await deleteConsentData(store, purpose);
    notify();
    return removed;
  }, []);

  return { states: data?.states ?? null, onAccount: data?.onAccount ?? false, grant, withdraw, deleteData };
}

