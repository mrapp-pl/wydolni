// Open Food Facts: adresy publicznego API i bezpieczne odczytanie produktu (dane z zewnątrz = walidacja).
// Licencja bazy: ODbL — przy każdym produkcie z OFF pokazujemy atrybucję z linkiem.
// Limity OFF: 10 wyszukiwań/min, 15 odczytów produktu/min na IP; bez wyszukiwania „w trakcie pisania”.

import { fetchWithTimeout } from "./fetch-timeout";
import { round1 } from "./round";

export const OFF = {
  base: "https://world.openfoodfacts.org",
  /** wyszukiwarka pełnotekstowa OFF (search-a-licious); stare cgi/search.pl bywa niedostępne (503) */
  searchBase: "https://search.openfoodfacts.org",
  userAgent: "Wydolni/0.1 (kontakt w przygotowaniu)",
  license: "ODbL",
  licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
  pageSize: 20,
  /** pola pobierane z API (mniej danych, szybsza odpowiedź) */
  fields: ["code", "product_name", "product_name_pl", "brands", "nutriments", "nova_group"],
} as const;

export interface OffFood {
  code: string;
  name: string;
  brand: string | null;
  kcal: number;
  proteinG: number | null;
  carbsG: number | null;
  sugarG: number | null;
  fatG: number | null;
  fiberG: number | null;
  saltG: number | null;
  /** grupa NOVA 1–4 (stopień przetworzenia); null = OFF nie zna */
  novaGroup: number | null;
}

/** Adres wyszukiwania (pełny tekst) — wywołujemy tylko po zatwierdzeniu formularza. */
export function offSearchUrl(query: string, pageSize: number = OFF.pageSize): string {
  const params = new URLSearchParams({
    q: query.trim(),
    page_size: String(pageSize),
    langs: "pl,en",
    fields: OFF.fields.join(","),
  });
  return `${OFF.searchBase}/search?${params.toString()}`;
}

/** Zapasowy adres wyszukiwania (stare API cgi/search.pl). */
export function offLegacySearchUrl(query: string, pageSize: number = OFF.pageSize): string {
  const params = new URLSearchParams({
    search_terms: query.trim(),
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: String(pageSize),
    lc: "pl",
    fields: OFF.fields.join(","),
  });
  return `${OFF.base}/cgi/search.pl?${params.toString()}`;
}

/** Adres produktu po kodzie kreskowym. */
export function offProductUrl(code: string): string {
  return `${OFF.base}/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF.fields.join(",")}`;
}

/** Strona produktu w OFF (link w atrybucji). */
export function offProductPage(code: string): string {
  return `${OFF.base}/product/${encodeURIComponent(code)}`;
}

/** Kod kreskowy EAN/UPC (8–14 cyfr) — wtedy szukamy produktu wprost, nie pełnym tekstem. */
export function isBarcode(query: string): boolean {
  return /^\d{8,14}$/.test(query.trim());
}

const KJ_PER_KCAL = 4.184;
const SALT_PER_SODIUM = 2.5;

function num(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : null;
}

const str = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

/** Wartość na 100 g w rozsądnym zakresie; inaczej null (błędy w bazie OFF się zdarzają). */
function grams(value: unknown, max = 100, digits = 1): number | null {
  const n = num(value);
  if (n === null || n < 0 || n > max) return null;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** Marki: tekst "A, B" (stare API) albo lista (search-a-licious) → pierwsza marka. */
function brandOf(value: unknown): string | null {
  const first = Array.isArray(value) ? value.find((v) => str(v)) : str(value)?.split(",")[0];
  return str(first) ?? null;
}

/** Grupa NOVA: liczba całkowita 1–4 (OFF podaje liczbę albo tekst). */
function novaOf(value: unknown): number | null {
  const n = num(value);
  return n !== null && Number.isInteger(n) && n >= 1 && n <= 4 ? n : null;
}

/** Produkt z odpowiedzi OFF → wartości na 100 g; null, gdy brak nazwy, kodu albo energii. */
export function parseOffProduct(raw: unknown): OffFood | null {
  if (typeof raw !== "object" || raw === null) return null;
  const p = raw as Record<string, unknown>;
  const code = str(p.code);
  const name = str(p.product_name_pl) ?? str(p.product_name);
  const n = (typeof p.nutriments === "object" && p.nutriments !== null ? p.nutriments : {}) as Record<string, unknown>;
  if (!code || !name) return null;

  let kcal = num(n["energy-kcal_100g"]);
  if (kcal === null) {
    const kj = num(n["energy-kj_100g"]) ?? num(n["energy_100g"]);
    kcal = kj === null ? null : kj / KJ_PER_KCAL;
  }
  if (kcal === null || kcal < 0 || kcal > 900) return null;

  const sodium = num(n["sodium_100g"]);
  const salt = grams(n["salt_100g"], 100, 2) ?? (sodium !== null ? grams(sodium * SALT_PER_SODIUM, 100, 2) : null);

  return {
    code,
    name,
    brand: brandOf(p.brands),
    kcal: round1(kcal),
    proteinG: grams(n["proteins_100g"]),
    carbsG: grams(n["carbohydrates_100g"]),
    sugarG: grams(n["sugars_100g"]),
    fatG: grams(n["fat_100g"]),
    fiberG: grams(n["fiber_100g"]),
    saltG: salt,
    novaGroup: novaOf(p.nova_group),
  };
}

/** Odpowiedź wyszukiwania (`hits` albo `products`) lub produktu (`product: {…}`) → lista produktów bez duplikatów kodów. */
export function parseOffResponse(raw: unknown): OffFood[] {
  if (typeof raw !== "object" || raw === null) return [];
  const r = raw as { hits?: unknown; products?: unknown; product?: unknown };
  const list = Array.isArray(r.hits) ? r.hits : Array.isArray(r.products) ? r.products : r.product ? [r.product] : [];
  const seen = new Set<string>();
  return list.flatMap((item) => {
    const food = parseOffProduct(item);
    if (!food || seen.has(food.code)) return [];
    seen.add(food.code);
    return [food];
  });
}

export type OffLookup = { kind: "ok"; products: OffFood[] } | { kind: "rateLimited" } | { kind: "error" } | { kind: "unavailable" };

type OffFetch = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<Response>;

/**
 * Looks a food up by name or barcode through the Wydolni server (`/api/off`).
 * Never throws: no server address → `unavailable`, query under 2 characters → empty `ok`,
 * HTTP 429 → `rateLimited`, any other failure (non-OK, network, timeout, bad JSON) → `error`.
 */
export async function lookupOff(fetchFn: OffFetch, apiUrl: string, query: string): Promise<OffLookup> {
  const base = apiUrl.trim().replace(/\/+$/, "");
  if (base === "") return { kind: "unavailable" };
  const q = query.trim();
  if (q.length < 2) return { kind: "ok", products: [] };
  try {
    const res = await fetchWithTimeout(fetchFn, `${base}/api/off?q=${encodeURIComponent(q)}`, { headers: { Accept: "application/json" } });
    if (res.status === 429) return { kind: "rateLimited" };
    if (!res.ok) return { kind: "error" };
    const body = (await res.json()) as { products?: OffFood[] };
    return { kind: "ok", products: Array.isArray(body.products) ? body.products : [] };
  } catch {
    return { kind: "error" };
  }
}
