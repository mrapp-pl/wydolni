// Ogranicznik zapytań „okno przesuwne na klucz” (np. adres IP) dla publicznych tras API. Czysta funkcja czasu:
// zegar podaje wywołujący, więc test nie czeka. Pamięć jest ograniczona (maxKeys) — przy przepełnieniu
// najpierw wygasają wpisy z przeszłości, a gdy to nie wystarcza, odpada najstarszy klucz.
// Uwaga: stan jest per instancja serwera — to tarcza przed nadużyciem, nie gwarancja globalnego limitu.

export type RateLimiter = {
  /** true = zapytanie dozwolone (i zliczone); false = limit w oknie wyczerpany. */
  allow(key: string, now: number): boolean;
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
  };
}

/** Klucz klienta z nagłówków proxy: pierwszy adres z `x-forwarded-for`, inaczej wspólny kosz „unknown”. */
export function clientKey(headers: { get(name: string): string | null }): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first && first.length <= 64 ? first : "unknown";
}
