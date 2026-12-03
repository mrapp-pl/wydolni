// Które strony programowe prerenderujemy przy budowie. Vercel Hobby ma 10 GB na wszystkie wdrożenia, a każda
// prerenderowana strona to ok. 0,3–0,5 MB (HTML + RSC + segmenty), więc długie listy budujemy tylko w podzbiorze.
// Pozostałe adresy z tych samych list renderują się przy pierwszym wejściu: `ensureStatic = "navigation"` na stronie
// sprawia, że pierwsza odpowiedź czeka na pełny render (pełny HTML z H1 i tabelą, nie powłoka), a wynik trafia do
// pamięci podręcznej ISR. Nieznany adres nadal daje 404, a sitemap wymienia wszystkie strony (z pełnych list w core).
// Tylko listy z danych w kodzie — strony czytające pliki z content/ (miasta, starty, blog) zostają prerenderowane w całości.

/** Najczęstsze cele czasowe na 5 km, 10 km, w półmaratonie i maratonie (/tempo/[slug]). */
const TEMPO = [
  "5-km-20-min", "5-km-25-min", "5-km-30-min",
  "10-km-40-min", "10-km-45-min", "10-km-50-min", "10-km-55-min", "10-km-60-min",
  "polmaraton-1-30", "polmaraton-1-45", "polmaraton-2-00", "polmaraton-2-15",
  "maraton-3-00", "maraton-3-30", "maraton-4-00", "maraton-4-30", "maraton-5-00",
] as const;

/** Tabele tempa dla głównych dystansów (/tabela-tempa/[dystans]). */
const TABELA_TEMPA = ["3-km", "5-km", "10-km", "15-km", "polmaraton", "maraton", "mila"] as const;

/** Najważniejsze hasła słownika (/slownik/[slug]). */
const SLOWNIK = [
  "vo2max", "tempo-progowe", "kadencja", "strefy-tetna", "hrmax-tetno-maksymalne", "fartlek", "interwaly", "rozbieganie",
  "dlugie-wybieganie", "negative-split", "taper", "pace-tempo", "maraton", "polmaraton", "parkrun",
] as const;

/** Pierwsza jednostka z każdej grupy katalogu (/katalog/[kod]). */
const KATALOG = ["d1", "e1", "g1", "k1", "p1", "s1", "v1"] as const;

/** Najczęściej używane kalkulatory (/kalkulatory/[slug] i /app/kalkulatory/[slug]). */
const KALKULATORY = [
  "tempo-czas-dystans", "prognoza-wyniku", "prognoza-maratonu", "tempa-treningowe", "strefy-tetna", "vo2max-cooper",
  "kalorie-bieg", "tempo-na-5-km", "tempo-na-10-km", "tempo-na-polmaraton", "tempo-na-maraton", "min-km-na-km-h",
  "km-na-mile", "ile-do-zyciowki", "cel-roczny", "czas-maratonu-z-tempa", "czas-polmaratonu-z-tempa", "kadencja-dlugosc-kroku",
] as const;

export const PRERENDERED = { tempo: TEMPO, tabelaTempa: TABELA_TEMPA, slownik: SLOWNIK, katalog: KATALOG, kalkulatory: KALKULATORY } as const;

/** Adresy z `curated`, które istnieją w `all` (kolejność z `all`). Nieaktualny wpis listy nie psuje budowy — wyłapuje go test. */
export function prerenderSubset(all: readonly string[], curated: readonly string[]): string[] {
  const wanted = new Set(curated);
  return all.filter((slug) => wanted.has(slug));
}
