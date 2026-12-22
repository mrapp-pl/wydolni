// Bulk import into the journal: several activity files, a Garmin "Export Your Data" archive or the Strava account
// archive. Everything stays on the device except FIT decoding (server, Garmin SDK licence). Archives are read slice by
// slice (a multi-gigabyte export is never loaded whole) and files are imported one at a time, so memory stays flat.
// The heavy lifting (ZIP/gzip parsing and limits, Strava CSV, duplicate rule) lives in `@wydolni/core`.

import { MAX_ACTIVITY_FILE_MB, decodeUtf8, type ActivityFileKind } from "@wydolni/core/activity-import";
import { ActivityParseError, prepareImport, type ParsedActivity } from "@wydolni/core/activity-model";
import { gunzipActivity, isGzip, type Gunzip } from "@wydolni/core/activity-gzip";
import {
  MAX_ZIP_ENTRIES,
  ZipError,
  activityPathKind,
  bytesZipSource,
  createDuplicateIndex,
  planZipImport,
  readZipEntries,
  readZipEntry,
  stripGzipSuffix,
  type InflateRaw,
  type ZipSource,
} from "@wydolni/core/activity-zip";
import { applyStravaMeta, findStravaActivitiesCsv, parseStravaActivitiesCsv, stravaFileKey, type StravaActivityMeta } from "@wydolni/core/strava-export";
import type { ActivitiesRepo } from "@wydolni/data/activities";

export interface ImportInput {
  name: string;
  bytes: Uint8Array;
}

export interface ImportFailure {
  name: string;
  code: string;
}

/** A file the user picked, read lazily by ranges (`File.slice`), so a huge archive is never held in memory. */
export interface PickedFile extends ZipSource {
  readonly name: string;
}

/** Hard cap on activity files in one batch (a 15-year Strava history is ~6000; the rest can go in a second batch). */
export const MAX_BATCH_FILES = 20_000;
/** Entries listed from a picked archive (the Strava export also holds photos and other data we skip). */
export const MAX_ARCHIVE_ENTRIES = 200_000;
/** `activities.csv` of a long Strava history can be tens of MB. */
const MAX_STRAVA_CSV_BYTES = 64 * 1024 * 1024;
/** Upper bound for one inflated ZIP entry (activity files are capped lower by the callers). */
const MAX_INFLATE_BYTES = MAX_STRAVA_CSV_BYTES;
const MAX_ZIP_DEPTH = 2;
/** Waiting for the server limit this many times in a row on the same file gives up on it. */
const MAX_RATE_RETRIES = 10;

async function blobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") return new Uint8Array(await blob.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

export function pickedFromFile(file: File): PickedFile {
  return { name: file.name, size: file.size, read: (offset, length) => blobBytes(file.slice(offset, offset + length)) };
}

export function pickedFromBytes(name: string, bytes: Uint8Array): PickedFile {
  return { name, ...bytesZipSource(bytes) };
}

/** Reads a stream up to `maxBytes`; more than that is refused as TOO_BIG (never buffered). */
async function readCapped(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new ZipError("TOO_BIG");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Browser inflate for raw DEFLATE data (ZIP entries). */
export const browserInflateRaw: InflateRaw = (data) =>
  readCapped(new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw")), MAX_INFLATE_BYTES);

/** Browser gunzip (Strava `*.fit.gz`, `*.gpx.gz`); stops at `maxBytes`. */
export const browserGunzip: Gunzip = (data, maxBytes) =>
  readCapped(new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip")), maxBytes);

/** Maps a ZIP/gzip problem to one of the `journal.import.errors.*` codes. */
export function zipErrorCode(error: unknown): string {
  if (error instanceof RangeError) return "ZIP_TOO_LARGE"; // the browser could not allocate the buffer
  if (!(error instanceof ZipError)) return "CORRUPT";
  switch (error.code) {
    case "NOT_ZIP":
    case "TRUNCATED":
    case "CORRUPT":
      return "CORRUPT";
    case "TOO_BIG":
      return "TOO_BIG";
    case "ZIP64":
    case "TOO_MANY_ENTRIES":
      return "ZIP_TOO_LARGE";
    default:
      return "ZIP_UNSUPPORTED";
  }
}

/** An `.gz` activity file is unpacked (with the size and ratio limits); anything else is returned as is. */
export async function unwrapGzip(input: ImportInput, gunzip: Gunzip = browserGunzip): Promise<ImportInput> {
  if (!isGzip(input.bytes)) return input;
  return { name: stripGzipSuffix(input.name), bytes: await gunzipActivity(input.bytes, gunzip) };
}

/** The server said "too many files": wait `retryAfterS` seconds and send the same file again. */
export class RateLimitedError extends Error {
  readonly retryAfterS: number;
  constructor(retryAfterS: number) {
    super("RATE_LIMITED");
    this.name = "RateLimitedError";
    this.retryAfterS = retryAfterS;
  }
}

/** One file to import, loaded only when its turn comes. */
interface QueuedFile {
  name: string;
  kind: ActivityFileKind | "zip" | null;
  depth: number;
  meta: StravaActivityMeta | null;
  load(): Promise<Uint8Array>;
}

/** FIT goes through the rate-limited server, so browser-parsed GPX/TCX go first and nobody waits for them. */
const priority = (kind: QueuedFile["kind"]): number => (kind === "fit" ? 1 : kind === "zip" ? 2 : 0);

async function stravaIndex(source: ZipSource, entries: Parameters<typeof findStravaActivitiesCsv>[0], inflate: InflateRaw): Promise<Map<string, StravaActivityMeta> | null> {
  const csv = findStravaActivitiesCsv(entries);
  if (!csv) return null;
  try {
    return parseStravaActivitiesCsv(decodeUtf8(await readZipEntry(source, csv, inflate, MAX_STRAVA_CSV_BYTES)));
  } catch {
    return null; // without the CSV the files still import, only with generic titles
  }
}

async function planArchive(name: string, source: ZipSource, depth: number, inflate: InflateRaw, failures: ImportFailure[]): Promise<QueuedFile[]> {
  try {
    const entries = await readZipEntries(source, depth === 0 ? MAX_ARCHIVE_ENTRIES : MAX_ZIP_ENTRIES);
    const meta = await stravaIndex(source, entries, inflate);
    return planZipImport(entries).files.map((planned) => ({
      name: `${name}/${planned.entry.name}`,
      kind: planned.kind,
      depth: depth + 1,
      meta: meta?.get(stravaFileKey(planned.entry.name)) ?? null,
      load: () => readZipEntry(source, planned.entry, inflate),
    }));
  } catch (error) {
    failures.push({ name, code: zipErrorCode(error) });
    return [];
  }
}

const isZipBytes = (bytes: Uint8Array): boolean => bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;

export interface BatchProgress {
  done: number;
  total: number;
  /** seconds left until the server accepts files again; null when not waiting */
  waitS: number | null;
}

export interface BatchResult {
  added: string[];
  duplicates: number;
  /** added workouts that came with the runner's effort rating from the watch */
  rated: number;
  unreadable: ImportFailure[];
  /** the user stopped the import before the end */
  stopped: boolean;
}

export interface BatchDeps {
  repo: Pick<ActivitiesRepo, "list" | "addImported">;
  /** file → activity; throws ActivityParseError, or RateLimitedError when the server asks to wait */
  parse(input: ImportInput): Promise<ParsedActivity>;
  inflate?: InflateRaw;
  gunzip?: Gunzip;
  sleep?(ms: number): Promise<void>;
  onProgress?(progress: BatchProgress): void;
  shouldStop?(): boolean;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function failureCode(error: unknown): string {
  if (error instanceof ActivityParseError) return error.code;
  if (error instanceof ZipError || error instanceof RangeError) return zipErrorCode(error);
  return "UNKNOWN";
}

/**
 * Imports files and archives one by one. Duplicates (same start ± 60 s and distance ± 1 %, against the journal and
 * earlier files of the batch) are skipped; Strava archive rows give titles and types; the server limit is waited out.
 * Never throws for a single bad file — it lands in `unreadable`.
 */
export async function runBatchImport(picked: readonly PickedFile[], deps: BatchDeps): Promise<BatchResult> {
  const inflate = deps.inflate ?? browserInflateRaw;
  const gunzip = deps.gunzip ?? browserGunzip;
  const sleep = deps.sleep ?? wait;
  const stop = () => deps.shouldStop?.() ?? false;
  const result: BatchResult = { added: [], duplicates: 0, rated: 0, unreadable: [], stopped: false };

  const saved = await deps.repo.list();
  const seen = createDuplicateIndex(saved.filter((a) => a.source !== "manual").map((a) => ({ startedAt: a.started_at, distanceM: a.distance_m ?? 0 })));

  let done = 0;
  let total = 0;
  const progress = (waitS: number | null = null) => deps.onProgress?.({ done, total, waitS });

  /** Parses one file; on RATE_LIMITED counts down the server's Retry-After and tries again. null = stopped meanwhile. */
  async function parseWithWait(input: ImportInput): Promise<ParsedActivity | null> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await deps.parse(input);
      } catch (error) {
        if (!(error instanceof RateLimitedError)) throw error;
        if (attempt >= MAX_RATE_RETRIES) throw new ActivityParseError("RATE_LIMITED");
        for (let s = error.retryAfterS; s > 0; s--) {
          if (stop()) return null;
          progress(s);
          await sleep(1000);
        }
        if (stop()) return null;
        progress();
      }
    }
  }

  const queue: QueuedFile[] = [];
  let capped = false;
  const enqueue = (files: QueuedFile[], from: string) => {
    for (const file of files) {
      if (queue.length + done >= MAX_BATCH_FILES) {
        if (!capped) result.unreadable.push({ name: from, code: "TOO_MANY_FILES" });
        capped = true;
        return;
      }
      queue.push(file);
    }
  };
  for (const file of picked) {
    if (/\.zip$/i.test(file.name)) enqueue(await planArchive(file.name, file, 0, inflate, result.unreadable), file.name);
    else if (file.size > MAX_ACTIVITY_FILE_MB * 1024 * 1024) result.unreadable.push({ name: file.name, code: "TOO_BIG" });
    else enqueue([{ name: file.name, kind: activityPathKind(file.name)?.kind ?? null, depth: 0, meta: null, load: async () => file.read(0, file.size) }], file.name);
  }
  queue.sort((a, b) => priority(a.kind) - priority(b.kind));
  total = queue.length;
  progress();

  while (queue.length > 0) {
    if (stop()) {
      result.stopped = true;
      break;
    }
    const item = queue.shift()!;
    try {
      const bytes = await item.load();
      if (item.kind === "zip" || (item.kind === null && isZipBytes(bytes))) {
        if (item.depth >= MAX_ZIP_DEPTH) result.unreadable.push({ name: item.name, code: "ZIP_UNSUPPORTED" });
        else {
          const before = queue.length;
          enqueue(await planArchive(item.name, bytesZipSource(bytes), item.depth, inflate, result.unreadable), item.name);
          total += queue.length - before;
        }
      } else {
        const input = await unwrapGzip({ name: item.name, bytes }, gunzip);
        const parsed = await parseWithWait(input);
        if (parsed === null) {
          result.stopped = true;
          break;
        }
        const data = prepareImport(applyStravaMeta(parsed, item.meta));
        const fingerprint = { startedAt: data.startedAt, distanceM: data.totals.distanceM ?? 0 };
        if (seen.find(fingerprint)) result.duplicates++;
        else {
          const { activity } = await deps.repo.addImported(data);
          result.added.push(activity.id);
          if (data.rpe !== null) result.rated++;
          seen.add(fingerprint);
        }
      }
    } catch (error) {
      result.unreadable.push({ name: item.name, code: failureCode(error) });
    }
    done++;
    progress();
  }
  return result;
}
