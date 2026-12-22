// Gzip-compressed activity files (`123.fit.gz`, `123.gpx.gz` — the Strava account archive stores them so).
// Pure: the inflate step is injected (`DecompressionStream("gzip")` in the browser, `zlib.gunzipSync` in tests) and must
// stop at `maxBytes`. The trailer (CRC-32 and size) is checked here, together with the same size and zip-bomb ratio
// limits that apply to ZIP entries — always on the decompressed size, never only on what the header declares.

import { MAX_ZIP_ENTRY_MB, MAX_ZIP_RATIO, ZipError, crc32 } from "./activity-zip";

/** Inflates gzip data; must throw (or return more than `maxBytes`) instead of producing unbounded output. */
export type Gunzip = (data: Uint8Array, maxBytes: number) => Promise<Uint8Array> | Uint8Array;

const GZIP_HEADER = 18; // 10-byte header + 8-byte trailer, the smallest possible member

/** Gzip magic bytes (1f 8b) with the DEFLATE method. */
export function isGzip(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0x1f && bytes[1] === 0x8b && bytes[2] === 0x08;
}

const u32 = (b: Uint8Array, o: number): number => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;

/** CRC-32 and size (mod 2^32) of the uncompressed data, from the last 8 bytes. */
export function gzipTrailer(bytes: Uint8Array): { crc32: number; size: number } {
  if (!isGzip(bytes) || bytes.length < GZIP_HEADER) throw new ZipError("CORRUPT");
  return { crc32: u32(bytes, bytes.length - 8), size: u32(bytes, bytes.length - 4) };
}

/**
 * Decompresses one gzip activity file. Throws ZipError: TOO_BIG above the activity file limit, BOMB above the
 * compression ratio limit (declared or real), CORRUPT for anything that does not inflate to the declared size and CRC.
 */
export async function gunzipActivity(bytes: Uint8Array, gunzip: Gunzip, maxBytes = MAX_ZIP_ENTRY_MB * 1024 * 1024): Promise<Uint8Array> {
  const trailer = gzipTrailer(bytes);
  if (trailer.size > maxBytes) throw new ZipError("TOO_BIG");
  if (trailer.size / bytes.length > MAX_ZIP_RATIO) throw new ZipError("BOMB");
  let data: Uint8Array;
  try {
    data = await gunzip(bytes, maxBytes);
  } catch (error) {
    if (error instanceof ZipError) throw error;
    throw new ZipError("CORRUPT");
  }
  if (data.length > maxBytes) throw new ZipError("TOO_BIG");
  if (data.length / bytes.length > MAX_ZIP_RATIO) throw new ZipError("BOMB");
  if (data.length % 0x1_0000_0000 !== trailer.size || crc32(data) !== trailer.crc32) throw new ZipError("CORRUPT");
  return data;
}
