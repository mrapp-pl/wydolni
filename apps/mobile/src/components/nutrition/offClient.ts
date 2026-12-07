// Open Food Facts na telefonie — wyłącznie przez serwer Wydolni (`/api/off`: User-Agent, limity, bez logów zapytań).
// Adres serwera z EXPO_PUBLIC_API_URL; bez niego wyszukiwarka OFF i skaner są niedostępne (tryb lokalny).
// Logika zapytania i obsługa błędów żyje w `@wydolni/core/off` (`lookupOff`, z testami).

import { lookupOff, type OffLookup } from "@wydolni/core/off";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

/** Czy aplikacja zna adres serwera (bez niego OFF i skaner pokazują „wymaga połączenia z serwisem”). */
export const offAvailable = API_URL !== "";

export type { OffLookup };

/** Wyszukiwanie po nazwie albo kodzie kreskowym (serwer sam rozpoznaje kod 8–14 cyfr). */
export function offLookup(query: string): Promise<OffLookup> {
  return lookupOff(fetch, API_URL, query);
}
