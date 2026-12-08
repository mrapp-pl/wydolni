export type OfflineHint = { href: string; label: string };

/**
 * Skróty ze strony /offline, które faktycznie otworzą się bez internetu: tylko te, których kopia jest w pamięci
 * service workera. Gdy sprawdzenie się nie uda (brak Cache API, błąd), zwracamy wszystkie — jak bez sprawdzania.
 */
export async function cachedHints(hints: readonly OfflineHint[], has: (href: string) => Promise<boolean>): Promise<OfflineHint[]> {
  try {
    const found = await Promise.all(hints.map((h) => has(h.href)));
    return hints.filter((_, i) => found[i]);
  } catch {
    return [...hints];
  }
}
