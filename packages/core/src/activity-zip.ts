// Reading a ZIP (for example a Garmin "Export Your Data" archive) and planning a bulk import of the activity files in it.
// Pure and dependency-free: the central directory is parsed here, while the DEFLATE step is injected
// (`DecompressionStream("deflate-raw")` in the browser, `zlib.inflateRawSync` in Node and tests).
// Limits protect against zip bombs: declared sizes are checked before anything is inflated and verified afterwards.

import { MAX_ACTIVITY_FILE_MB, decodeUtf8, type ActivityFileKind } from "./activity-import";

export const MAX_ZIP_ENTRIES = 20_000;
export const MAX_ZIP_ENTRY_MB = MAX_ACTIVITY_FILE_MB;
/** Compressed entries larger than this ratio are refused (activity files compress ~10:1 at most). */
export const MAX_ZIP_RATIO = 200;

export type ZipErrorCode = "NOT_ZIP" | "TRUNCATED" | "TOO_MANY_ENTRIES" | "ZIP64" | "ENCRYPTED" | "METHOD" | "TOO_BIG" | "BOMB" | "CORRUPT";

export class ZipError extends Error {
  readonly code: ZipErrorCode;
  constructor(code: ZipErrorCode) {
    super(code);
    this.name = "ZipError";
    this.code = code;
  }
}

export interface ZipEntry {
  name: string;
  /** 0 = stored, 8 = deflate */
  method: number;
  compressedSize: number;
  size: number;
  crc32: number;
  localHeaderOffset: number;
  isDirectory: boolean;
  encrypted: boolean;
}

const u16 = (b: Uint8Array, o: number): number => b[o]! | (b[o + 1]! << 8);
const u32 = (b: Uint8Array, o: number): number => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;

function entryName(bytes: Uint8Array, utf8: boolean): string {
  if (utf8) return decodeUtf8(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]!);
  return out;
}

/** Lists the entries of a ZIP from its central directory. Throws ZipError for anything that is not a plain, bounded ZIP. */
export function listZipEntries(bytes: Uint8Array): ZipEntry[] {
  if (bytes.length < 22) throw new ZipError("NOT_ZIP");
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (u32(bytes, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError(bytes[0] === 0x50 && bytes[1] === 0x4b ? "TRUNCATED" : "NOT_ZIP");
  const count = u16(bytes, eocd + 10);
  const cdSize = u32(bytes, eocd + 12);
  const cdOffset = u32(bytes, eocd + 16);
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new ZipError("ZIP64");
  if (count > MAX_ZIP_ENTRIES) throw new ZipError("TOO_MANY_ENTRIES");
  if (cdOffset + cdSize > eocd) throw new ZipError("CORRUPT");

  const entries: ZipEntry[] = [];
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    if (p + 46 > bytes.length || u32(bytes, p) !== 0x02014b50) throw new ZipError("CORRUPT");
    const flags = u16(bytes, p + 8);
    const nameLen = u16(bytes, p + 28);
    const extraLen = u16(bytes, p + 30);
    const commentLen = u16(bytes, p + 32);
    if (p + 46 + nameLen > bytes.length) throw new ZipError("CORRUPT");
    const name = entryName(bytes.subarray(p + 46, p + 46 + nameLen), (flags & 0x800) !== 0);
    const compressedSize = u32(bytes, p + 20);
    const size = u32(bytes, p + 24);
    const localHeaderOffset = u32(bytes, p + 42);
    if (compressedSize === 0xffffffff || size === 0xffffffff || localHeaderOffset === 0xffffffff) throw new ZipError("ZIP64");
    entries.push({
      name,
      method: u16(bytes, p + 10),
      compressedSize,
      size,
      crc32: u32(bytes, p + 16),
      localHeaderOffset,
      isDirectory: name.endsWith("/"),
      encrypted: (flags & 1) !== 0,
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

let crcTable: Uint32Array | null = null;

export function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export type InflateRaw = (data: Uint8Array) => Promise<Uint8Array> | Uint8Array;

/**
 * The stored (still compressed) bytes of one entry, after the encryption, method, ratio and bounds checks, but without a
 * size cap: for callers that stream the inflated data instead of holding it (caller must enforce its own size cap).
 */
export function zipEntryRawData(bytes: Uint8Array, entry: ZipEntry): Uint8Array {
  if (entry.encrypted) throw new ZipError("ENCRYPTED");
  if (entry.method !== 0 && entry.method !== 8) throw new ZipError("METHOD");
  if (entry.compressedSize > 0 && entry.size / entry.compressedSize > MAX_ZIP_RATIO) throw new ZipError("BOMB");
  const o = entry.localHeaderOffset;
  if (o + 30 > bytes.length || u32(bytes, o) !== 0x04034b50) throw new ZipError("CORRUPT");
  const start = o + 30 + u16(bytes, o + 26) + u16(bytes, o + 28);
  if (start + entry.compressedSize > bytes.length) throw new ZipError("TRUNCATED");
  return bytes.subarray(start, start + entry.compressedSize);
}

/** Extracts one entry. Checks limits first, then size and CRC of the result; the inflate step is injected. */
export async function extractZipEntry(bytes: Uint8Array, entry: ZipEntry, inflateRaw: InflateRaw): Promise<Uint8Array> {
  if (entry.size > MAX_ZIP_ENTRY_MB * 1024 * 1024) throw new ZipError("TOO_BIG");
  const raw = zipEntryRawData(bytes, entry);
  let data: Uint8Array;
  if (entry.method === 0) data = raw;
  else {
    try {
      data = await inflateRaw(raw);
    } catch {
      throw new ZipError("CORRUPT");
    }
  }
  if (data.length !== entry.size || crc32(data) !== entry.crc32) throw new ZipError("CORRUPT");
  return data;
}

export interface PlannedEntry {
  entry: ZipEntry;
  kind: ActivityFileKind | "zip";
}

export interface ZipImportPlan {
  /** activity files (and nested ZIPs to open next) in archive order */
  files: PlannedEntry[];
  /** entries ignored on purpose: directories, macOS metadata, hidden files, other file types */
  skipped: number;
}

/** Garmin exports nest FIT files in further ZIPs, so ".zip" entries are kept for a second pass. */
export function planZipImport(entries: readonly ZipEntry[]): ZipImportPlan {
  const files: PlannedEntry[] = [];
  let skipped = 0;
  for (const entry of entries) {
    const path = entry.name.replace(/\\/g, "/");
    const segments = path.split("/");
    const base = segments[segments.length - 1] ?? "";
    const unsafe = path.startsWith("/") || segments.includes("..");
    const hidden = segments.includes("__MACOSX") || base.startsWith(".");
    const ext = /\.([a-z0-9]+)$/i.exec(base)?.[1]?.toLowerCase();
    const kind = ext === "fit" || ext === "gpx" || ext === "tcx" ? ext : ext === "zip" ? "zip" : null;
    if (entry.isDirectory || unsafe || hidden || !kind) skipped++;
    else files.push({ entry, kind });
  }
  return { files, skipped };
}

// ── Duplicates ───────────────────────────────────────────────────────────────

export interface ActivityFingerprint {
  startedAt: string;
  distanceM: number;
}

export const DUPLICATE_START_TOLERANCE_S = 60;
export const DUPLICATE_DISTANCE_TOLERANCE = 0.01;

/** Same start (± 60 s) and distance (± 1 %, or ± 20 m for very short ones) = the same workout seen twice. */
export function isDuplicateActivity(a: ActivityFingerprint, b: ActivityFingerprint): boolean {
  const dt = Math.abs(Date.parse(a.startedAt) - Date.parse(b.startedAt)) / 1000;
  if (!Number.isFinite(dt) || dt > DUPLICATE_START_TOLERANCE_S) return false;
  const tolerance = Math.max(20, Math.max(a.distanceM, b.distanceM) * DUPLICATE_DISTANCE_TOLERANCE);
  return Math.abs(a.distanceM - b.distanceM) <= tolerance;
}

export interface BatchItem<T extends ActivityFingerprint = ActivityFingerprint> {
  name: string;
  /** the parsed activity, or the reason it could not be read */
  result: { ok: true; activity: T } | { ok: false; code: string };
}

export interface BatchSummary<T extends ActivityFingerprint = ActivityFingerprint> {
  imported: { name: string; activity: T }[];
  duplicates: { name: string; of: string }[];
  unreadable: { name: string; code: string }[];
}

/** Splits a batch into new activities, duplicates (against `existing` and earlier items of the batch) and unreadable files. */
export function summarizeBatch<T extends ActivityFingerprint>(items: readonly BatchItem<T>[], existing: readonly ActivityFingerprint[] = []): BatchSummary<T> {
  const summary: BatchSummary<T> = { imported: [], duplicates: [], unreadable: [] };
  for (const item of items) {
    if (!item.result.ok) {
      summary.unreadable.push({ name: item.name, code: item.result.code });
      continue;
    }
    const activity = item.result.activity;
    if (existing.some((e) => isDuplicateActivity(e, activity))) {
      summary.duplicates.push({ name: item.name, of: "existing" });
      continue;
    }
    const earlier = summary.imported.find((i) => isDuplicateActivity(i.activity, activity));
    if (earlier) summary.duplicates.push({ name: item.name, of: earlier.name });
    else summary.imported.push({ name: item.name, activity });
  }
  return summary;
}
