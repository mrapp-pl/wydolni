// Odczyt ciała żądania z twardym limitem bajtów. Nagłówek Content-Length jest opcjonalny (transfer „chunked”),
// a `request.arrayBuffer()` / `request.text()` wczytują całość do pamięci przed jakimkolwiek sprawdzeniem —
// dlatego czytamy strumień kawałkami i przerywamy po przekroczeniu limitu.

/** Bajty strumienia albo null, gdy przekroczono `maxBytes` (strumień jest wtedy anulowany). */
export async function readLimited(stream: ReadableStream<Uint8Array> | null, maxBytes: number): Promise<Uint8Array | null> {
  if (!stream) return new Uint8Array(0);
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
