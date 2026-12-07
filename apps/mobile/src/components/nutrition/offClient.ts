// Open Food Facts na telefonie — wyłącznie przez serwer Wydolni (`/api/off`: User-Agent, limity, bez logów zapytań).
// Adres serwera z EXPO_PUBLIC_API_URL; bez niego wyszukiwarka OFF i skaner są niedostępne (tryb lokalny).

import { fetchWithTimeout } from "@wydolni/core/fetch-timeout";
import type { OffFood } from "@wydolni/core/off";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

/** Czy aplikacja zna adres serwera (bez niego OFF i skaner pokazują „wymaga połączenia z serwisem”). */
export const offAvailable = API_URL !== "";

export type OffLookup = { kind: "ok"; products: OffFood[] } | { kind: "rateLimited" } | { kind: "error" } | { kind: "unavailable" };

/** Wyszukiwanie po nazwie albo kodzie kreskowym (serwer sam rozpoznaje kod 8–14 cyfr). */
export async function offLookup(query: string): Promise<OffLookup> {
  if (!offAvailable) return { kind: "unavailable" };
  const q = query.trim();
  if (q.length < 2) return { kind: "ok", products: [] };
  try {
    const res = await fetchWithTimeout(fetch, `${API_URL}/api/off?q=${encodeURIComponent(q)}`, { headers: { Accept: "application/json" } });
    if (res.status === 429) return { kind: "rateLimited" };
    if (!res.ok) return { kind: "error" };
    const body = (await res.json()) as { products?: OffFood[] };
    return { kind: "ok", products: Array.isArray(body.products) ? body.products : [] };
  } catch {
    return { kind: "error" };
  }
}
