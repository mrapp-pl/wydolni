// Bezpieczne osadzanie JSON-LD w <script>: ucieczka `<` (oraz U+2028/2029), żeby treść nie mogła zamknąć znacznika.

/** Serializuje dane do JSON-a bezpiecznego w `<script type="application/ld+json">`. `JSON.parse` zwraca wejście. */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Most entries a single ItemList carries; longer hubs are cut (search engines ignore the tail of huge lists). */
export const ITEM_LIST_MAX = 100;

export interface ItemListEntry {
  name: string;
  /** Absolute URL. */
  url: string;
}

/**
 * schema.org ItemList from `{name, url}` pairs (positions from 1). Capped at `max` (default `ITEM_LIST_MAX`);
 * hubs whose list is the whole page content pass a larger `max`. Empty input → `null`.
 */
export function itemListJsonLd(items: readonly ItemListEntry[], max: number = ITEM_LIST_MAX): object | null {
  if (items.length === 0) return null;
  const kept = items.slice(0, max);
  return {
    "@type": "ItemList",
    numberOfItems: kept.length,
    itemListElement: kept.map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.name, url: e.url })),
  };
}
