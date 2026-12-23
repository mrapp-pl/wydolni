// Shared text normalisation for client-side filters and site search.

/** Lowercase, strip diacritics (also Polish ł) and collapse whitespace. */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Search form: `normalizeSearchText` with hyphens as spaces ("single-leg" = "single leg"). */
export function searchForm(text: string): string {
  return normalizeSearchText(text.replace(/-/g, " "));
}
