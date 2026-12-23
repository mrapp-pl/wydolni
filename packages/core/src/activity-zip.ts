// Reading a ZIP (a Garmin "Export Your Data" archive or the Strava account archive) and planning a bulk import of the
// activity files in it. Pure and dependency-free: the central directory is parsed here, while the DEFLATE step is
// injected (`DecompressionStream("deflate-raw")` in the browser, `zlib.inflateRawSync` in Node and tests).
// Two ways in: `listZipEntries(bytes)` for an archive held in memory, and `readZipEntries(source)` for random access
// (a browser `File` read slice by slice, so a multi-gigabyte export is never loaded whole). ZIP64 is supported.
// Limits protect against zip bombs: declared sizes are checked before anything is inflated and verified afterwards.

import { MAX_ACTIVITY_FILE_MB, decodeUtf8, type ActivityFileKind } from "./activity-import";

export const MAX_ZIP_ENTRIES = 20_000;
export const MAX_ZIP_ENTRY_MB = MAX_ACTIVITY_FILE_MB;
/** Compressed entries larger than this ratio are refused (activity files compress ~10:1 at most). */
export const MAX_ZIP_RATIO = 200;
/** Central directory read in one go by `readZipEntries` (≈ 200 000 entries with long paths). */
export const MAX_ZIP_DIRECTORY_MB = 64;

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

/** Random access to an archive: a `File` in the browser (`file.slice(...).arrayBuffer()`), bytes in tests. */
export interface ZipSource {
  readonly size: number;
  read(offset: number, length: number): Promise<Uint8Array> | Uint8Array;
}

export function bytesZipSource(bytes: Uint8Array): ZipSource {
  return { size: bytes.length, read: (offset, length) => bytes.subarray(offset, offset + length) };
}

const u16 = (b: Uint8Array, o: number): number => b[o]! | (b[o + 1]! << 8);
const u32 = (b: Uint8Array, o: number): number => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;
/** 64-bit little endian; anything beyond 2^53 cannot be an offset in a real file. */
function u64(b: Uint8Array, o: number): number {
  const hi = u32(b, o + 4);
  if (hi >= 0x200000) throw new ZipError("ZIP64");
  return hi * 0x1_0000_0000 + u32(b, o);
}

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;
const SIG_END64 = 0x06064b50;
const SIG_LOCATOR64 = 0x07064b50;
const END_SIZE = 22;
const LOCATOR64_SIZE = 20;
const END64_SIZE = 56;
const CENTRAL_SIZE = 46;
const LOCAL_SIZE = 30;
/** Bytes at the end of the file that hold the end record (22 bytes + a comment of up to 65 535). */
export const ZIP_TAIL_BYTES = END_SIZE + 0xffff + LOCATOR64_SIZE;

function entryName(bytes: Uint8Array, utf8: boolean): string {
  if (utf8) return decodeUtf8(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]!);
  return out;
}

/** Where the central directory is: its offset, size and number of entries. */
export interface ZipDirectory {
  offset: number;
  size: number;
  count: number;
}

/**
 * Reads the end record from the last `ZIP_TAIL_BYTES` of the file (`tailStart` = where the tail begins in the file).
 * Returns the directory, or — for ZIP64 — the file offset of the ZIP64 end record to read next (`parseZip64End`).
 */
export function parseZipEnd(tail: Uint8Array, tailStart: number): { directory: ZipDirectory } | { zip64EndOffset: number; endOffset: number } {
  if (tail.length < END_SIZE) throw new ZipError("NOT_ZIP");
  let at = -1;
  for (let i = tail.length - END_SIZE; i >= 0; i--) {
    if (u32(tail, i) === SIG_END) {
      at = i;
      break;
    }
  }
  if (at < 0) throw new ZipError(tailStart === 0 && tail[0] === 0x50 && tail[1] === 0x4b ? "TRUNCATED" : "NOT_ZIP");
  if (at >= LOCATOR64_SIZE && u32(tail, at - LOCATOR64_SIZE) === SIG_LOCATOR64) {
    if (u32(tail, at - LOCATOR64_SIZE + 16) > 1) throw new ZipError("ZIP64"); // split over several disks
    return { zip64EndOffset: u64(tail, at - LOCATOR64_SIZE + 8), endOffset: tailStart + at - LOCATOR64_SIZE };
  }
  const count = u16(tail, at + 10);
  const size = u32(tail, at + 12);
  const offset = u32(tail, at + 16);
  // ZIP64 markers without the ZIP64 locator: an archive we cannot address
  if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) throw new ZipError("ZIP64");
  if (offset + size > tailStart + at) throw new ZipError("CORRUPT");
  return { directory: { offset, size, count } };
}

/** The ZIP64 end record (56 bytes at the offset given by the locator); `endOffset` = where the locator starts. */
export function parseZip64End(record: Uint8Array, endOffset: number, recordOffset: number): ZipDirectory {
  if (record.length < END64_SIZE || u32(record, 0) !== SIG_END64 || recordOffset > endOffset) throw new ZipError("CORRUPT");
  const count = u64(record, 32);
  const size = u64(record, 40);
  const offset = u64(record, 48);
  if (offset + size > recordOffset) throw new ZipError("CORRUPT");
  return { offset, size, count };
}

function checkDirectory(directory: ZipDirectory, maxEntries: number): void {
  if (directory.count > maxEntries || directory.size > MAX_ZIP_DIRECTORY_MB * 1024 * 1024) throw new ZipError("TOO_MANY_ENTRIES");
  if (directory.count * CENTRAL_SIZE > directory.size) throw new ZipError("CORRUPT");
}

/** ZIP64 extended information (extra field 0x0001): 64-bit values for the fields set to 0xFFFFFFFF, in this order. */
function applyZip64Extra(extra: Uint8Array, entry: { size: number; compressedSize: number; localHeaderOffset: number }): void {
  const needSize = entry.size === 0xffffffff;
  const needCompressed = entry.compressedSize === 0xffffffff;
  const needOffset = entry.localHeaderOffset === 0xffffffff;
  if (!needSize && !needCompressed && !needOffset) return;
  for (let p = 0; p + 4 <= extra.length; ) {
    const id = u16(extra, p);
    const len = u16(extra, p + 2);
    if (p + 4 + len > extra.length) break;
    if (id === 0x0001) {
      let q = p + 4;
      const end = q + len;
      const next = (): number => {
        if (q + 8 > end) throw new ZipError("CORRUPT");
        const v = u64(extra, q);
        q += 8;
        return v;
      };
      if (needSize) entry.size = next();
      if (needCompressed) entry.compressedSize = next();
      if (needOffset) entry.localHeaderOffset = next();
      return;
    }
    p += 4 + len;
  }
  throw new ZipError("CORRUPT");
}

/** Parses `count` central directory records (the bytes of the directory alone). */
export function parseZipDirectory(cd: Uint8Array, count: number): ZipEntry[] {
  const entries: ZipEntry[] = [];
  let p = 0;
  for (let n = 0; n < count; n++) {
    if (p + CENTRAL_SIZE > cd.length || u32(cd, p) !== SIG_CENTRAL) throw new ZipError("CORRUPT");
    const flags = u16(cd, p + 8);
    const nameLen = u16(cd, p + 28);
    const extraLen = u16(cd, p + 30);
    const commentLen = u16(cd, p + 32);
    if (p + CENTRAL_SIZE + nameLen + extraLen > cd.length) throw new ZipError("CORRUPT");
    const name = entryName(cd.subarray(p + CENTRAL_SIZE, p + CENTRAL_SIZE + nameLen), (flags & 0x800) !== 0);
    const sizes = { compressedSize: u32(cd, p + 20), size: u32(cd, p + 24), localHeaderOffset: u32(cd, p + 42) };
    applyZip64Extra(cd.subarray(p + CENTRAL_SIZE + nameLen, p + CENTRAL_SIZE + nameLen + extraLen), sizes);
    entries.push({
      name,
      method: u16(cd, p + 10),
      ...sizes,
      crc32: u32(cd, p + 16),
      isDirectory: name.endsWith("/"),
      encrypted: (flags & 1) !== 0,
    });
    p += CENTRAL_SIZE + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Lists the entries of a ZIP held in memory. Throws ZipError for anything that is not a plain, bounded ZIP. */
export function listZipEntries(bytes: Uint8Array, maxEntries = MAX_ZIP_ENTRIES): ZipEntry[] {
  if (bytes.length < END_SIZE) throw new ZipError("NOT_ZIP");
  const tailStart = Math.max(0, bytes.length - ZIP_TAIL_BYTES);
  const end = parseZipEnd(bytes.subarray(tailStart), tailStart);
  const directory =
    "directory" in end ? end.directory : parseZip64End(bytes.subarray(end.zip64EndOffset, end.zip64EndOffset + END64_SIZE), end.endOffset, end.zip64EndOffset);
  checkDirectory(directory, maxEntries);
  return parseZipDirectory(bytes.subarray(directory.offset, directory.offset + directory.size), directory.count);
}

/** Same as `listZipEntries`, but reads only the end of the file and the central directory. */
export async function readZipEntries(source: ZipSource, maxEntries = MAX_ZIP_ENTRIES): Promise<ZipEntry[]> {
  if (source.size < END_SIZE) throw new ZipError("NOT_ZIP");
  const tailStart = Math.max(0, source.size - ZIP_TAIL_BYTES);
  const end = parseZipEnd(await source.read(tailStart, source.size - tailStart), tailStart);
  const directory =
    "directory" in end ? end.directory : parseZip64End(await source.read(end.zip64EndOffset, END64_SIZE), end.endOffset, end.zip64EndOffset);
  checkDirectory(directory, maxEntries);
  const cd = await source.read(directory.offset, directory.size);
  if (cd.length !== directory.size) throw new ZipError("TRUNCATED");
  return parseZipDirectory(cd, directory.count);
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

function checkEntry(entry: ZipEntry): void {
  if (entry.encrypted) throw new ZipError("ENCRYPTED");
  if (entry.method !== 0 && entry.method !== 8) throw new ZipError("METHOD");
  if (entry.compressedSize > 0 && entry.size / entry.compressedSize > MAX_ZIP_RATIO) throw new ZipError("BOMB");
}

/** Offset of the entry data, from the 30-byte local header that starts at `entry.localHeaderOffset`. */
function localDataStart(header: Uint8Array, entry: ZipEntry): number {
  if (header.length < LOCAL_SIZE || u32(header, 0) !== SIG_LOCAL) throw new ZipError("CORRUPT");
  return entry.localHeaderOffset + LOCAL_SIZE + u16(header, 26) + u16(header, 28);
}

/**
 * The stored (still compressed) bytes of one entry, after the encryption, method, ratio and bounds checks, but without a
 * size cap: for callers that stream the inflated data instead of holding it (caller must enforce its own size cap).
 */
export function zipEntryRawData(bytes: Uint8Array, entry: ZipEntry): Uint8Array {
  checkEntry(entry);
  const start = localDataStart(bytes.subarray(entry.localHeaderOffset, entry.localHeaderOffset + LOCAL_SIZE), entry);
  if (start + entry.compressedSize > bytes.length) throw new ZipError("TRUNCATED");
  return bytes.subarray(start, start + entry.compressedSize);
}

async function inflateChecked(raw: Uint8Array, entry: ZipEntry, inflateRaw: InflateRaw): Promise<Uint8Array> {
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

/** Extracts one entry. Checks limits first, then size and CRC of the result; the inflate step is injected. */
export async function extractZipEntry(bytes: Uint8Array, entry: ZipEntry, inflateRaw: InflateRaw, maxBytes = MAX_ZIP_ENTRY_MB * 1024 * 1024): Promise<Uint8Array> {
  if (entry.size > maxBytes) throw new ZipError("TOO_BIG");
  return inflateChecked(zipEntryRawData(bytes, entry), entry, inflateRaw);
}

/** `extractZipEntry` for random access: reads the local header and the entry data only. */
export async function readZipEntry(source: ZipSource, entry: ZipEntry, inflateRaw: InflateRaw, maxBytes = MAX_ZIP_ENTRY_MB * 1024 * 1024): Promise<Uint8Array> {
  if (entry.size > maxBytes) throw new ZipError("TOO_BIG");
  const start = await entryDataStart(source, entry);
  const raw = await source.read(start, entry.compressedSize);
  if (raw.length !== entry.compressedSize) throw new ZipError("TRUNCATED");
  return inflateChecked(raw, entry, inflateRaw);
}

/** Where the stored (maybe compressed) bytes of an entry lie in the archive, after the same checks as `readZipEntry`. */
async function entryDataStart(source: ZipSource, entry: ZipEntry): Promise<number> {
  checkEntry(entry);
  if (entry.localHeaderOffset + LOCAL_SIZE > source.size) throw new ZipError("TRUNCATED");
  const start = localDataStart(await source.read(entry.localHeaderOffset, LOCAL_SIZE), entry);
  if (start + entry.compressedSize > source.size) throw new ZipError("TRUNCATED");
  return start;
}

/**
 * The stored bytes of one entry as a source of their own, read by ranges. For nested archives: a Garmin export keeps
 * years of FIT files in one inner ZIP of hundreds of megabytes, which must not be held in memory. An entry with method 0
 * can be read as an archive directly; a compressed one has to be inflated by the caller (who sets the size cap).
 */
export async function zipEntrySource(source: ZipSource, entry: ZipEntry): Promise<ZipSource> {
  const start = await entryDataStart(source, entry);
  const size = entry.compressedSize;
  return { size, read: (offset, length) => source.read(start + offset, Math.max(0, Math.min(length, size - offset))) };
}

export interface PlannedEntry {
  entry: ZipEntry;
  kind: ActivityFileKind | "zip";
  /** gzip-compressed activity file (`.fit.gz`, `.gpx.gz`, `.tcx.gz` — the Strava archive stores them so) */
  gzip: boolean;
}

export interface ZipImportPlan {
  /** activity files (and nested ZIPs to open next) in archive order */
  files: PlannedEntry[];
  /** entries ignored on purpose: directories, macOS metadata, hidden files, other file types */
  skipped: number;
}

/** What an archive path holds: an activity file (maybe gzipped), a nested ZIP, or nothing we read. */
export function activityPathKind(path: string): { kind: ActivityFileKind | "zip"; gzip: boolean } | null {
  const base = path.replace(/\\/g, "/").split("/").pop() ?? "";
  const m = /\.(fit|gpx|tcx|zip)(\.gz)?$/i.exec(base);
  if (!m) return null;
  const kind = m[1]!.toLowerCase() as ActivityFileKind | "zip";
  const gzip = m[2] !== undefined;
  if (kind === "zip" && gzip) return null;
  return { kind, gzip };
}

/** File name without the trailing `.gz` ("activities/123.fit.gz" → "activities/123.fit"). */
export function stripGzipSuffix(name: string): string {
  return name.replace(/\.gz$/i, "");
}

/** Activities in an archive: Garmin exports nest FIT files in further ZIPs (kept for a second pass), Strava gzips them. */
export function planZipImport(entries: readonly ZipEntry[]): ZipImportPlan {
  const files: PlannedEntry[] = [];
  let skipped = 0;
  for (const entry of entries) {
    const path = entry.name.replace(/\\/g, "/");
    const segments = path.split("/");
    const base = segments[segments.length - 1] ?? "";
    const unsafe = path.startsWith("/") || segments.includes("..");
    const hidden = segments.includes("__MACOSX") || base.startsWith(".");
    const kind = activityPathKind(path);
    if (entry.isDirectory || unsafe || hidden || !kind) skipped++;
    else files.push({ entry, ...kind });
  }
  return { files, skipped };
}

// ── Duplicates ───────────────────────────────────────────────────────────────

export interface ActivityFingerprint {
  startedAt: string;
  distanceM: number;
}

export const DUPLICATE_START_TOLERANCE_S = 60;
/** Two recordings of one run (watch file and GPS track) differ by a few percent; two workouts never start in one minute. */
export const DUPLICATE_DISTANCE_TOLERANCE = 0.05;

/** Same start (± 60 s) and distance (± 5 %, or ± 20 m for very short ones) = the same workout seen twice. */
export function isDuplicateActivity(a: ActivityFingerprint, b: ActivityFingerprint): boolean {
  const dt = Math.abs(Date.parse(a.startedAt) - Date.parse(b.startedAt)) / 1000;
  if (!Number.isFinite(dt) || dt > DUPLICATE_START_TOLERANCE_S) return false;
  const tolerance = Math.max(20, Math.max(a.distanceM, b.distanceM) * DUPLICATE_DISTANCE_TOLERANCE);
  return Math.abs(a.distanceM - b.distanceM) <= tolerance;
}

/**
 * Duplicate lookup for a big batch: fingerprints bucketed by start minute, so checking thousands of files against
 * thousands of saved workouts stays linear. Same rule as `isDuplicateActivity`.
 */
export function createDuplicateIndex<T extends ActivityFingerprint = ActivityFingerprint>(initial: readonly T[] = []) {
  const buckets = new Map<number, T[]>();
  const bucketOf = (fp: ActivityFingerprint): number | null => {
    const ms = Date.parse(fp.startedAt);
    return Number.isFinite(ms) ? Math.floor(ms / (DUPLICATE_START_TOLERANCE_S * 1000)) : null;
  };
  const index = {
    /** The saved fingerprint that `fp` duplicates, or null. */
    find(fp: ActivityFingerprint): T | null {
      const b = bucketOf(fp);
      if (b === null) return null;
      for (const k of [b - 1, b, b + 1]) {
        const hit = buckets.get(k)?.find((other) => isDuplicateActivity(other, fp));
        if (hit) return hit;
      }
      return null;
    },
    add(fp: T): void {
      const b = bucketOf(fp);
      if (b === null) return;
      const list = buckets.get(b);
      if (list) list.push(fp);
      else buckets.set(b, [fp]);
    },
    /** Forgets an added entry (its save failed), so another copy of the workout can still be imported. */
    remove(fp: T): void {
      const list = buckets.get(bucketOf(fp) ?? Number.NaN);
      const at = list?.indexOf(fp) ?? -1;
      if (at >= 0) list!.splice(at, 1);
    },
  };
  for (const fp of initial) index.add(fp);
  return index;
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
