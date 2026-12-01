// Odcisk tekstu źródła: skróty (hash) n-gramów słów. Pozwala sprawdzić podobieństwo szkicu do źródła
// bez przechowywania cudzego tekstu (art. 26³ ust. 3 pr. aut.: nie archiwizujemy pełnych kopii).

export const SHINGLE_SIZE = 5;

export type Fingerprint = {
  url: string;
  /** Data pobrania `YYYY-MM-DD`. */
  fetched: string;
  n: number;
  /** Posortowane, unikalne skróty FNV-1a 32-bit n-gramów słów. */
  hashes: number[];
};

/** Słowa po normalizacji: małe litery, bez interpunkcji; cyfry zostają (wyniki, czasy). */
export function words(text: string): string[] {
  return (
    text
      .normalize("NFC")
      .toLowerCase()
      .replace(/[„”"“'’`«»]/g, " ")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

/** FNV-1a 32-bit — szybki, deterministyczny, nieodwracalny w praktyce dla n-gramów. */
export function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Skróty kolejnych n-gramów (w kolejności występowania, z powtórzeniami). */
export function shingleHashes(text: string, n = SHINGLE_SIZE): number[] {
  const w = words(text);
  const out: number[] = [];
  for (let i = 0; i + n <= w.length; i++) out.push(fnv1a(w.slice(i, i + n).join(" ")));
  return out;
}

export function makeFingerprint(url: string, text: string, fetched: string, n = SHINGLE_SIZE): Fingerprint {
  return { url, fetched, n, hashes: [...new Set(shingleHashes(text, n))].sort((a, b) => a - b) };
}

export type Similarity = {
  /** Udział n-gramów szkicu obecnych w źródle (0–1). */
  containment: number;
  /** Najdłuższy ciąg słów przepisany dosłownie ze źródła. */
  longestRunWords: number;
  shingles: number;
};

/** Podobieństwo fragmentu szkicu do odcisku źródła. */
export function similarity(draftText: string, fingerprint: Fingerprint): Similarity {
  const source = new Set(fingerprint.hashes);
  const hashes = shingleHashes(draftText, fingerprint.n);
  if (hashes.length === 0) return { containment: 0, longestRunWords: 0, shingles: 0 };
  let hits = 0;
  let run = 0;
  let longest = 0;
  for (const h of hashes) {
    if (source.has(h)) {
      hits++;
      run++;
      longest = Math.max(longest, run);
    } else run = 0;
  }
  return {
    containment: hits / hashes.length,
    longestRunWords: longest === 0 ? 0 : longest + fingerprint.n - 1,
    shingles: hashes.length,
  };
}
