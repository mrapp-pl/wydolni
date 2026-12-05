/** Anchor id of a recurring run card; shared by the page markup and its ItemList JSON-LD. */
export const recurringAnchor = (id: string) => `bieg-${id}`;

/** ItemList entries for recurring runs: every item points to its own card anchor on the page. */
export function recurringItemListElements(
  runs: readonly { id: string; name: string; city: string }[],
  pageUrl: string,
): { "@type": "ListItem"; position: number; name: string; url: string }[] {
  return runs.map((r, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: `${r.name} — ${r.city}`,
    url: `${pageUrl}#${recurringAnchor(r.id)}`,
  }));
}
