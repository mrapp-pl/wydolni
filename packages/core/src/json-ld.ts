// Bezpieczne osadzanie JSON-LD w <script>: ucieczka `<` (oraz U+2028/2029), żeby treść nie mogła zamknąć znacznika.

/** Serializuje dane do JSON-a bezpiecznego w `<script type="application/ld+json">`. `JSON.parse` zwraca wejście. */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
