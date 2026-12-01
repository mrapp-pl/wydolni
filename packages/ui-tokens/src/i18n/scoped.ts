// Strona serwerowa: wycina ze słownika `pl` poddrzewa pod podanymi prefiksami i przekazuje je komponentowi
// klienckiemu (patrz scoped-client.ts). Importuj tylko w komponentach serwerowych/stronach.
import { pl } from "./pl";
import type { ScopedMessages } from "./scoped-client";

export function pickMessages(prefixes: readonly string[]): ScopedMessages {
  const out: Record<string, unknown> = {};
  for (const prefix of prefixes) {
    const parts = prefix.split(".");
    let src: unknown = pl;
    for (const p of parts) src = typeof src === "object" && src !== null ? (src as Record<string, unknown>)[p] : undefined;
    if (src === undefined) throw new Error(`pickMessages: brak prefiksu ${prefix}`);
    let dst = out;
    for (const p of parts.slice(0, -1)) dst = (dst[p] ??= {}) as Record<string, unknown>;
    dst[parts[parts.length - 1]!] = src;
  }
  return out as ScopedMessages;
}
