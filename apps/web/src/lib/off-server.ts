import "server-only";
import { OFF, isBarcode, offLegacySearchUrl, offProductUrl, offSearchUrl, parseOffResponse, type OffFood } from "@wydolni/core/off";

// Zapytania do publicznego API Open Food Facts z serwera: przeglądarka nie może ustawić nagłówka User-Agent, którego
// wymaga OFF, a jeden licznik pilnuje limitów OFF (10 wyszukiwań i 15 odczytów produktu na minutę na IP) — wspólny
// dla wyszukiwarki w Żywieniu (/api/off) i rozpoznawania posiłków przez AI (/api/ai/meal).
// Zapytań nie logujemy (to informacja o diecie). Wyniki są już zwalidowane przez @wydolni/core/off.

const WINDOW_MS = 60_000;
const LIMITS = { search: 10, product: 15 } as const;
const recent: Record<keyof typeof LIMITS, number[]> = { search: [], product: [] };

/** Ostatnie wyniki wyszukiwania (5 min) — to samo zapytanie nie zużywa drugi raz limitu OFF. */
const CACHE_MS = 5 * 60_000;
const cache = new Map<string, { at: number; products: OffFood[] }>();

function allow(kind: keyof typeof LIMITS, now: number): boolean {
  const list = recent[kind].filter((ts) => now - ts < WINDOW_MS);
  recent[kind] = list;
  if (list.length >= LIMITS[kind]) return false;
  list.push(now);
  return true;
}

function get(url: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(10_000);
  return fetch(url, {
    headers: { "User-Agent": OFF.userAgent, Accept: "application/json" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    cache: "no-store",
  });
}

export type OffResult = { ok: true; products: OffFood[] } | { ok: false; reason: "rate_limited" | "upstream" };

/** Wyszukiwanie po nazwie albo odczyt produktu po kodzie kreskowym (8–14 cyfr). Zapytanie: 2–100 znaków. */
export async function searchOff(query: string, signal?: AbortSignal): Promise<OffResult> {
  const q = query.trim();
  const key = q.toLocaleLowerCase("pl");
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_MS) return { ok: true, products: hit.products };

  const barcode = isBarcode(q);
  if (!allow(barcode ? "product" : "search", now)) return { ok: false, reason: "rate_limited" };
  try {
    let res = await get(barcode ? offProductUrl(q) : offSearchUrl(q), signal);
    // Wyszukiwarka OFF bywa chwilowo niedostępna — wtedy stare API (ten sam limit).
    if (!barcode && res.status >= 500) res = await get(offLegacySearchUrl(q), signal);
    if (barcode && res.status === 404) return { ok: true, products: [] };
    if (res.status === 429) return { ok: false, reason: "rate_limited" };
    if (!res.ok) return { ok: false, reason: "upstream" };
    const products = parseOffResponse(await res.json());
    if (cache.size > 200) cache.clear();
    cache.set(key, { at: now, products });
    return { ok: true, products };
  } catch {
    return { ok: false, reason: "upstream" };
  }
}
