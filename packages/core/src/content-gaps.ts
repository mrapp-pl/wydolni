// Content wishlist for /pomoz: which city pages are still missing. Pure and deterministic — the web layer passes in
// the slugs it found in `content/miasta/` and renders the result; nothing is collected from users.

export interface CityTarget {
  slug: string;
  name: string;
}

/** Larger Polish cities we would like to cover. Order = priority (biggest and most-run cities first). */
export const CITY_TARGETS: readonly CityTarget[] = [
  { slug: "warszawa", name: "Warszawa" },
  { slug: "krakow", name: "Kraków" },
  { slug: "lodz", name: "Łódź" },
  { slug: "wroclaw", name: "Wrocław" },
  { slug: "poznan", name: "Poznań" },
  { slug: "gdansk", name: "Gdańsk" },
  { slug: "szczecin", name: "Szczecin" },
  { slug: "bydgoszcz", name: "Bydgoszcz" },
  { slug: "lublin", name: "Lublin" },
  { slug: "bialystok", name: "Białystok" },
  { slug: "katowice", name: "Katowice" },
  { slug: "gdynia", name: "Gdynia" },
  { slug: "czestochowa", name: "Częstochowa" },
  { slug: "radom", name: "Radom" },
  { slug: "torun", name: "Toruń" },
  { slug: "sosnowiec", name: "Sosnowiec" },
  { slug: "rzeszow", name: "Rzeszów" },
  { slug: "kielce", name: "Kielce" },
  { slug: "gliwice", name: "Gliwice" },
  { slug: "olsztyn", name: "Olsztyn" },
  { slug: "zabrze", name: "Zabrze" },
  { slug: "bielsko-biala", name: "Bielsko-Biała" },
  { slug: "bytom", name: "Bytom" },
  { slug: "zielona-gora", name: "Zielona Góra" },
  { slug: "rybnik", name: "Rybnik" },
  { slug: "ruda-slaska", name: "Ruda Śląska" },
  { slug: "opole", name: "Opole" },
  { slug: "tychy", name: "Tychy" },
  { slug: "gorzow-wielkopolski", name: "Gorzów Wielkopolski" },
  { slug: "dabrowa-gornicza", name: "Dąbrowa Górnicza" },
  { slug: "elblag", name: "Elbląg" },
  { slug: "plock", name: "Płock" },
  { slug: "walbrzych", name: "Wałbrzych" },
  { slug: "wloclawek", name: "Włocławek" },
  { slug: "tarnow", name: "Tarnów" },
  { slug: "chorzow", name: "Chorzów" },
  { slug: "koszalin", name: "Koszalin" },
  { slug: "kalisz", name: "Kalisz" },
  { slug: "legnica", name: "Legnica" },
  { slug: "slupsk", name: "Słupsk" },
  { slug: "grudziadz", name: "Grudziądz" },
  { slug: "jaworzno", name: "Jaworzno" },
  { slug: "nowy-sacz", name: "Nowy Sącz" },
  { slug: "jelenia-gora", name: "Jelenia Góra" },
  { slug: "konin", name: "Konin" },
  { slug: "pila", name: "Piła" },
  { slug: "siedlce", name: "Siedlce" },
  { slug: "inowroclaw", name: "Inowrocław" },
  { slug: "lubin", name: "Lubin" },
  { slug: "ostrow-wielkopolski", name: "Ostrów Wielkopolski" },
  { slug: "suwalki", name: "Suwałki" },
];

/** Default cap of items shown on /pomoz. */
export const MISSING_CONTENT_MAX = 10;

/** Cities from the target list that have no page yet (`existingSlugs` = slugs of `content/miasta/*.json`), in priority order, at most `max`. */
export function missingCities(existingSlugs: Iterable<string>, max: number = MISSING_CONTENT_MAX): CityTarget[] {
  const have = new Set(existingSlugs);
  const limit = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : MISSING_CONTENT_MAX;
  return CITY_TARGETS.filter((c) => !have.has(c.slug)).slice(0, limit);
}

/** City page data needed to tell whether a manual check is still missing. */
export interface CityVerification {
  slug: string;
  name: string;
  /** Day of the last manual check (YYYY-MM-DD) or null when nobody has checked the page yet. */
  verifiedAt: string | null;
}

/**
 * City pages that nobody has checked yet (`verifiedAt === null`), in `CITY_TARGETS` priority order (cities outside the
 * list follow in input order), at most `max`. Pure: the caller reads the files.
 */
export function unverifiedCities<T extends CityVerification>(cities: readonly T[], max: number = MISSING_CONTENT_MAX): T[] {
  const limit = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : MISSING_CONTENT_MAX;
  const rank = new Map(CITY_TARGETS.map((c, i) => [c.slug, i] as const));
  const pending = cities.filter((c) => c.verifiedAt === null);
  const ordered = pending
    .map((c, i) => ({ c, key: rank.get(c.slug) ?? CITY_TARGETS.length + i }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.c);
  return ordered.slice(0, limit);
}
