// Ogranicznik zapytań „okno przesuwne na klucz” (np. adres IP) dla publicznych tras API. Czysta funkcja czasu:
// zegar podaje wywołujący, więc test nie czeka. Pamięć jest ograniczona (maxKeys) — przy przepełnieniu
// najpierw wygasają wpisy z przeszłości, a gdy to nie wystarcza, odpada najstarszy klucz.
// Uwaga: stan jest per instancja serwera — to tarcza przed nadużyciem, nie gwarancja globalnego limitu.

export type RateLimiter = {
  /** true = zapytanie dozwolone (i zliczone); false = limit w oknie wyczerpany. */
  allow(key: string, now: number): boolean;
  /** Ile ms do zwolnienia miejsca w oknie dla klucza (0 = można od razu) — do nagłówka `Retry-After`. */
  retryAfterMs(key: string, now: number): number;
};

export function createRateLimiter(options: { limit: number; windowMs: number; maxKeys?: number }): RateLimiter {
  const { limit, windowMs, maxKeys = 5000 } = options;
  const hits = new Map<string, number[]>();

  function evict(now: number): void {
    for (const [key, times] of hits) {
      if (times[times.length - 1]! <= now - windowMs) hits.delete(key);
    }
    while (hits.size >= maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
  }

  return {
    allow(key, now) {
      const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      if (!hits.has(key) && hits.size >= maxKeys) evict(now);
      recent.push(now);
      hits.delete(key); // odświeża kolejność wstawienia (najstarszy klucz = najdawniej użyty)
      hits.set(key, recent);
      return true;
    },
    retryAfterMs(key, now) {
      const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
      if (recent.length < limit) return 0;
      // zwolni się, gdy z okna wypadnie tyle najstarszych wpisów, by zostało limit − 1
      return Math.max(0, recent[recent.length - limit]! + windowMs - now);
    },
  };
}

/** Klucz klienta z nagłówków proxy: pierwszy adres z `x-forwarded-for`, inaczej wspólny kosz „unknown”. */
export function clientKey(headers: { get(name: string): string | null }): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first && first.length <= 64 ? first : "unknown";
}

/** Domyślne czekanie, gdy serwer nie podał `Retry-After`. */
export const DEFAULT_RETRY_AFTER_S = 60;

/**
 * Sekundy z nagłówka `Retry-After` (liczba sekund albo data HTTP), ograniczone do 1–600 s; brak lub śmieci → `fallbackS`.
 * Klient czeka tyle, zanim spróbuje ponownie (import wielu plików FIT).
 */
export function retryAfterSeconds(header: string | null | undefined, now: number, fallbackS = DEFAULT_RETRY_AFTER_S): number {
  const raw = header?.trim() ?? "";
  let seconds = Number.NaN;
  if (/^\d+$/.test(raw)) seconds = Number(raw);
  else if (/[a-z]/i.test(raw)) {
    const at = Date.parse(raw);
    if (Number.isFinite(at)) seconds = Math.ceil((at - now) / 1000);
  }
  if (!Number.isFinite(seconds)) seconds = fallbackS;
  return Math.min(600, Math.max(1, seconds));
}
