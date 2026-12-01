// Konto (Supabase) obok trybu lokalnego. Repozytoria nie wiedzą, gdzie leżą dane: `localCollection` pyta magazyn
// o aktywne konto (`store.remote`) przy każdej operacji. Jest konto i kolekcja ma tabelę → Supabase; nie ma →
// urządzenie. Dzięki temu wylogowanie, zalogowanie i odświeżenie sesji nie wymagają przebudowy repozytoriów.

import type { Enums, Tables } from "@wydolni/db";
import type { BaseRow, Collection } from "./collection";
import type { KeyValueStore } from "./store";

/** Nowy wpis zgody na koncie (dowód: wersja dokumentu, SHA-256 pokazanej treści, kanał). */
export interface AccountConsentEntry {
  purpose: Enums<"consent_purpose">;
  granted: boolean;
  documentVersion: string;
  textHash: string;
  channel: Enums<"consent_channel">;
}

/** Zgody na koncie: odczyt własnych wierszy (RLS) i zapis wyłącznie przez `record_consent` (append-only). */
export interface AccountConsents {
  /** Wszystkie wpisy od najstarszego ([created_at, id]). */
  list(): Promise<Tables<"consents">[]>;
  /** Zapisuje wpis i zwraca jego id. */
  record(entry: AccountConsentEntry): Promise<string>;
}

/** Dane zalogowanego użytkownika. */
export interface CollectionBackend {
  /** Id konta (auth.uid()) — repozytoria dalej piszą `LOCAL_USER_ID`, adapter tłumaczy go na to id. */
  readonly userId: string;
  /** Czy kolekcja ma tabelę na koncie. Kolekcje bez tabeli zostają w urządzeniu także po zalogowaniu. */
  handles(name: string): boolean;
  /** Kolekcja na koncie albo null, gdy nie ma dla niej tabeli. */
  collection<T extends BaseRow>(name: string): Collection<T> | null;
  /** Zgody konta. Brak = konto nie umie ich podać → traktujemy jak brak zgód (fail-closed). */
  readonly consents?: AccountConsents;
}

/** Źródło konta: backend zalogowanego użytkownika albo null (tryb lokalny). Wołane przed każdą operacją. */
export interface RemoteSource {
  current(): Promise<CollectionBackend | null>;
}

/** Magazyn z podpiętym kontem. Bez `remote` (albo bez sesji) wszystko działa jak w trybie lokalnym. */
export function withRemote(store: KeyValueStore, remote: RemoteSource | null): KeyValueStore {
  const getAllKeys = store.getAllKeys;
  return {
    getItem: (key) => store.getItem(key),
    setItem: (key, value) => store.setItem(key, value),
    removeItem: (key) => store.removeItem(key),
    ...(getAllKeys ? { getAllKeys: () => getAllKeys.call(store) } : {}),
    ...(remote ? { remote } : {}),
  };
}

/** Backend aktywny w tej chwili (null = tryb lokalny). */
export async function activeBackend(store: KeyValueStore): Promise<CollectionBackend | null> {
  return store.remote ? store.remote.current() : null;
}
