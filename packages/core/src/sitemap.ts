// Pozycje mapy strony dla wpisów bloga (czysta funkcja: bez I/O, bez importów serwerowych).

export type SitemapPostInput = { slug: string; date: string; reviewed_at: string | null };
export type BlogSitemapEntry = { path: string; lastModified: string };

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Ścieżki `/blog/<slug>` z datą ostatniej zmiany (`reviewed_at`, a gdy go brak — `date`).
 * Pomija wpisy z niepoprawną datą i duplikaty slugów; pusta lista daje pustą tablicę.
 */
export function blogSitemapEntries(posts: readonly SitemapPostInput[]): BlogSitemapEntry[] {
  const seen = new Set<string>();
  const entries: BlogSitemapEntry[] = [];
  for (const post of posts) {
    const lastModified = post.reviewed_at ?? post.date;
    if (!post.slug || seen.has(post.slug) || !ISO_DAY.test(lastModified)) continue;
    seen.add(post.slug);
    entries.push({ path: `/blog/${post.slug}`, lastModified });
  }
  return entries;
}

/**
 * Ogólna data ostatniej przeglądu treści stron statycznych — do `dateModified` w JSON-LD, NIE do `lastmod` w sitemap
 * (jedna data na wszystkich adresach to fałszywy sygnał, #477). Aktualizuj RĘCZNIE; nie `new Date()` przy buildzie.
 */
export const CONTENT_UPDATED_AT = "2026-11-30";

/** Poprawna data `YYYY-MM-DD` (istniejący dzień kalendarza), niewybiegająca poza `today`. */
export function isValidLastModified(value: string, today: string): boolean {
  if (!ISO_DAY.test(value) || !ISO_DAY.test(today)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return false;
  return value <= today;
}
