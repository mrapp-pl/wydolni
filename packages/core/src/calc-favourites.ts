// Ulubione kalkulatory (web i aplikacja): czysta logika listy identyfikatorów; zapis robi każda platforma lokalnie.
// Import: `@wydolni/core/calc-favourites`.

export const FAVOURITES_MAX = 8;

/** Odczyt zapisanej listy: odrzuca śmieci, nieznane identyfikatory i duplikaty, obcina do limitu. */
export function parseFavourites(raw: string | null, known: ReadonlySet<string>): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const out: string[] = [];
    for (const x of value) if (typeof x === "string" && known.has(x) && !out.includes(x)) out.push(x);
    return out.slice(0, FAVOURITES_MAX);
  } catch {
    return [];
  }
}

/** Dodaje (na początek) albo usuwa identyfikator; nieznany jest ignorowany; po przekroczeniu limitu wypada najstarszy. */
export function toggleFavourite(current: readonly string[], id: string, known: ReadonlySet<string>): string[] {
  const clean = current.filter((x) => known.has(x));
  if (!known.has(id)) return clean.slice(0, FAVOURITES_MAX);
  if (clean.includes(id)) return clean.filter((x) => x !== id);
  return [id, ...clean].slice(0, FAVOURITES_MAX);
}
