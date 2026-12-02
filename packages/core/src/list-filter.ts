// Filtr listy po nazwie i opisie (kalkulatory na web i w aplikacji): bez rozróżniania wielkości liter
// i polskich znaków (ł, ż, ą…), wszystkie wpisane słowa muszą pasować. Import: `@wydolni/core/list-filter`.

export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export interface SearchableItem {
  name: string;
  description: string;
}

export function filterBySearch<T extends SearchableItem>(items: readonly T[], query: string): T[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...items];
  return items.filter((item) => {
    const haystack = normalizeSearch(`${item.name} ${item.description}`);
    return words.every((w) => haystack.includes(w));
  });
}
