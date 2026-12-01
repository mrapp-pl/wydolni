// Magazyn klucz–wartość, na którym stoi tryb lokalny. Kształt celowo zgodny z AsyncStorage
// (mobile) i z opakowanym localStorage (web), żeby adaptery były jednolinijkowe.

import type { RemoteSource } from "./remote";

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  /** Wszystkie klucze magazynu (nazwa jak w AsyncStorage). Opcjonalne: używa go tylko usunięcie danych (account.ts). */
  getAllKeys?(): Promise<readonly string[]>;
  /** Konto (Supabase). Podpina je `withRemote` (remote.ts); bez niego kolekcje są tylko w urządzeniu. */
  readonly remote?: RemoteSource;
}

/** Magazyn w pamięci — testy i renderowanie po stronie serwera. */
export function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = new Map(Object.entries(initial));
  return {
    async getItem(key) {
      return data.get(key) ?? null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
    async removeItem(key) {
      data.delete(key);
    },
    async getAllKeys() {
      return [...data.keys()];
    },
  };
}

/** Synchroniczny Storage przeglądarki (localStorage) jako KeyValueStore; błędy dostępu = brak danych. */
export function webStorage(storage: Storage): KeyValueStore {
  return {
    async getItem(key) {
      try {
        return storage.getItem(key);
      } catch {
        return null;
      }
    },
    async setItem(key, value) {
      storage.setItem(key, value);
    },
    async removeItem(key) {
      try {
        storage.removeItem(key);
      } catch {
        // prywatne okno / zablokowany storage — nie ma czego usuwać
      }
    },
    async getAllKeys() {
      try {
        const keys: string[] = [];
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key !== null) keys.push(key);
        }
        return keys;
      } catch {
        return [];
      }
    },
  };
}
