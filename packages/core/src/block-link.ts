/** Kotwica adresu, która otwiera generator bloku: `#blok` albo `#blok-<id startu>`. */
export const BLOCK_HASH = "#blok";

export function blockLink(raceId?: string): string {
  return `/app/plan${BLOCK_HASH}${raceId ? `-${raceId}` : ""}`;
}

/**
 * Czyta kotwicę adresu. `null` = generator ma zostać zwinięty,
 * `""` = otwórz bez wskazanego startu, inaczej id startu.
 */
export function parseBlockHash(hash: string): string | null {
  if (hash !== BLOCK_HASH && !hash.startsWith(`${BLOCK_HASH}-`)) return null;
  return hash.slice(BLOCK_HASH.length + 1);
}
