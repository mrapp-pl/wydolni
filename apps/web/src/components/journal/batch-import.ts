// Bulk import into the journal: several activity files, a Garmin "Export Your Data" archive or the Strava account
// archive. Everything stays on the device except FIT decoding (server, Garmin SDK licence). Archives are read slice by
// slice (a multi-gigabyte export is never loaded whole) and only a few files are open at a time, so memory stays flat.
// The heavy lifting (ZIP/gzip parsing and limits, activity lists, duplicate rule) lives in `@wydolni/core`.

import { MAX_ACTIVITY_FILE_MB, decodeUtf8, detectActivityFile, type ActivityFileKind } from "@wydolni/core/activity-import";
import { ActivityParseError, prepareImport, type ActivityImport, type ParsedActivity } from "@wydolni/core/activity-model";
import { FIT_TYPE_ACTIVITY, peekFit } from "@wydolni/core/activity-fit-peek";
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
  zipEntrySource,
  type ActivityFingerprint,
  type InflateRaw,
  type ZipEntry,
  type ZipSource,
} from "@wydolni/core/activity-zip";
import { garminActivityIndex, isGarminActivityList, parseGarminActivityList, type GarminActivityMeta } from "@wydolni/core/garmin-export";
import { classifyGarminFile } from "@wydolni/core/health-import-preview";
import { applyStravaMeta, findStravaActivitiesCsv, parseStravaActivitiesCsv, stravaFileKey, type StravaActivityMeta } from "@wydolni/core/strava-export";
import { isOwnFile, type ActivitiesRepo } from "@wydolni/data/activities";
import { saveErrorKind } from "@wydolni/data/save-error";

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
/** `activities.csv` (or Garmin's activity list) of a long history can be tens of MB. */
const MAX_LIST_BYTES = 64 * 1024 * 1024;
/** Upper bound for one inflated ZIP entry held in memory (activity files are capped lower by the callers). */
const MAX_INFLATE_BYTES = MAX_LIST_BYTES;
/** A nested archive above this size is not held in memory: Garmin puts years of FIT files in one inner ZIP. */
const NESTED_IN_MEMORY_BYTES = 8 * 1024 * 1024;
const MAX_NESTED_BYTES = 4 * 1024 * 1024 * 1024;
const NESTED_CHUNK_BYTES = 4 * 1024 * 1024;
const MAX_ZIP_DEPTH = 2;
/** Waiting for the server limit this many times in a row on the same file gives up on it. */
const MAX_RATE_RETRIES = 10;
/** Pauses before trying again after a lost connection, s. */
const CONNECTION_RETRY_S = [2, 5, 15];
/** Files that failed on the connection with no save in between: the network is gone, the rest waits for the next run. */
const MAX_CONNECTION_FAILURES = 3;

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

/** The server could not be reached, or failed on its side. */
export class ConnectionError extends Error {
  constructor() {
    super("CONNECTION");
    this.name = "ConnectionError";
  }
}

/** One file to import, loaded only when its turn comes. */
interface QueuedFile {
  name: string;
  kind: ActivityFileKind | null;
  meta: StravaActivityMeta | null;
  load(): Promise<Uint8Array>;
}

/** FIT goes through the rate-limited server, so browser-parsed GPX/TCX go first and nobody waits for them. */
const priority = (kind: QueuedFile["kind"]): number => (kind === "fit" ? 1 : 0);

async function stravaIndex(source: ZipSource, entries: Parameters<typeof findStravaActivitiesCsv>[0], inflate: InflateRaw): Promise<Map<string, StravaActivityMeta> | null> {
  const csv = findStravaActivitiesCsv(entries);
  if (!csv) return null;
  try {
    return parseStravaActivitiesCsv(decodeUtf8(await readZipEntry(source, csv, inflate, MAX_LIST_BYTES)));
  } catch {
    return null; // without the CSV the files still import, only with generic titles
  }
}

/** Inflates a big nested archive to a Blob (the browser keeps it on disk) and reads it by ranges from there. */
async function inflateToSource(packed: ZipSource, size: number): Promise<ZipSource> {
  let at = 0;
  const raw = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (at >= packed.size) return controller.close();
      const chunk = await packed.read(at, NESTED_CHUNK_BYTES);
      if (chunk.length === 0) return controller.error(new ZipError("TRUNCATED"));
      at += chunk.length;
      controller.enqueue(chunk);
    },
  });
  const reader = raw.pipeThrough(new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
  const blobs: Blob[] = [];
  let chunks: Uint8Array[] = [];
  let pending = 0;
  let total = 0;
  const flush = () => {
    blobs.push(new Blob(chunks as BlobPart[]));
    chunks = [];
    pending = 0;
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      pending += value.length;
      total += value.length;
      if (total > size) throw new ZipError("CORRUPT"); // more than the archive declared
      if (pending >= NESTED_CHUNK_BYTES) flush();
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error instanceof ZipError ? error : new ZipError("CORRUPT");
  }
  flush();
  if (total !== size) throw new ZipError("CORRUPT");
  const blob = new Blob(blobs);
  return { size: blob.size, read: (offset, length) => blobBytes(blob.slice(offset, offset + length)) };
}

async function openNested(source: ZipSource, entry: ZipEntry, inflate: InflateRaw): Promise<ZipSource> {
  if (entry.size > MAX_NESTED_BYTES) throw new ZipError("ZIP64");
  if (entry.size <= NESTED_IN_MEMORY_BYTES) return bytesZipSource(await readZipEntry(source, entry, inflate));
  const packed = await zipEntrySource(source, entry);
  return entry.method === 0 ? packed : inflateToSource(packed, entry.size);
}

/** What the picked files hold, before anything is imported. */
interface ImportPlan {
  files: QueuedFile[];
  garmin: GarminActivityMeta[];
  /** the archive also has Garmin sleep / resting heart rate / HRV files (a separate import) */
  health: boolean;
  failures: ImportFailure[];
}

/** Lists an archive and the archives inside it, so the number of files is known from the start. */
async function planArchive(name: string, source: ZipSource, depth: number, inflate: InflateRaw, plan: ImportPlan): Promise<void> {
  try {
    const entries = await readZipEntries(source, depth === 0 ? MAX_ARCHIVE_ENTRIES : MAX_ZIP_ENTRIES);
    const meta = await stravaIndex(source, entries, inflate);
    for (const entry of entries) {
      if (classifyGarminFile(entry.name)) plan.health = true;
      if (!isGarminActivityList(entry.name)) continue;
      try {
        plan.garmin.push(...parseGarminActivityList(JSON.parse(decodeUtf8(await readZipEntry(source, entry, inflate, MAX_LIST_BYTES)))));
      } catch {
        // without the list the workouts still import, only without their Garmin names
      }
    }
    for (const planned of planZipImport(entries).files) {
      const path = `${name}/${planned.entry.name}`;
      if (planned.kind === "zip") {
        if (depth + 1 >= MAX_ZIP_DEPTH) {
          plan.failures.push({ name: path, code: "ZIP_UNSUPPORTED" });
          continue;
        }
        try {
          await planArchive(path, await openNested(source, planned.entry, inflate), depth + 1, inflate, plan);
        } catch (error) {
          plan.failures.push({ name: path, code: zipErrorCode(error) });
        }
        continue;
      }
      plan.files.push({
        name: path,
        kind: planned.kind,
        meta: meta?.get(stravaFileKey(planned.entry.name)) ?? null,
        load: () => readZipEntry(source, planned.entry, inflate),
      });
    }
  } catch (error) {
    plan.failures.push({ name, code: zipErrorCode(error) });
  }
}

const isZipBytes = (bytes: Uint8Array): boolean => bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;

export interface BatchProgress {
  done: number;
  total: number;
  /** seconds left until the server accepts files again; null when not waiting */
  waitS: number | null;
}

/** A saved workout that got its missing name or effort rating from a second copy of the file. */
export interface FilledWorkout {
  id: string;
  fields: ("title" | "rpe")[];
}

/** Why the import ended before the last file: the user, the network, the session or a full browser storage. */
export type StopReason = "user" | "connection" | "session" | "storage";

export interface BatchResult {
  added: string[];
  duplicates: number;
  /** duplicates that filled a blank in the saved workout */
  filled: FilledWorkout[];
  /** files that hold no workout: daily monitoring and settings from the watch */
  skipped: number;
  /** added workouts that came with the runner's effort rating from the watch */
  rated: number;
  unreadable: ImportFailure[];
  /** null = every file was handled */
  stopped: StopReason | null;
  /** the archive also has sleep, resting heart rate or HRV files, which have their own import */
  health: boolean;
}

export interface BatchDeps {
  repo: Pick<ActivitiesRepo, "list" | "unfinishedImports" | "addImported" | "addImportedAgain" | "update">;
  /** file → activity; throws ActivityParseError, RateLimitedError when the server asks to wait, or ConnectionError */
  parse(input: ImportInput): Promise<ParsedActivity>;
  inflate?: InflateRaw;
  gunzip?: Gunzip;
  sleep?(ms: number): Promise<void>;
  onProgress?(progress: BatchProgress): void;
  shouldStop?(): boolean;
  /** files handled at the same time (default 1): the time goes to waiting for the server, not to the processor */
  parallel?: number;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function failureCode(error: unknown): string {
  if (error instanceof ActivityParseError) return error.code;
  if (error instanceof ZipError || error instanceof RangeError) return zipErrorCode(error);
  if (saveErrorKind(error) === "rejected") return "REJECTED";
  return "UNKNOWN";
}

const isConnection = (error: unknown): boolean => error instanceof ConnectionError || saveErrorKind(error) === "connection";

/** A workout known to the import: saved before, or saved (or being saved) by this batch. */
interface KnownWorkout extends ActivityFingerprint {
  /** null until the write has finished; stays null when it failed */
  id: string | null;
  saving: Promise<unknown> | null;
  title: string | null;
  rpe: number | null;
}

/**
 * Imports files and archives. Duplicates (same start ± 60 s and distance ± 5 %, against the journal and earlier files of
 * the batch) are skipped, but may fill a missing name or effort rating; the lists in the Strava and Garmin archives give
 * names and types; the server limit is waited out and a short network failure is retried. FIT files that are already
 * saved, or are not workouts, are recognised here and never sent, so starting the same import again is quick.
 * Never throws for a single bad file — it lands in `unreadable`.
 */
export async function runBatchImport(picked: readonly PickedFile[], deps: BatchDeps): Promise<BatchResult> {
  const inflate = deps.inflate ?? browserInflateRaw;
  const gunzip = deps.gunzip ?? browserGunzip;
  const sleep = deps.sleep ?? wait;
  const result: BatchResult = { added: [], duplicates: 0, filled: [], skipped: 0, rated: 0, unreadable: [], stopped: null, health: false };
  const stop = (): boolean => {
    if (result.stopped === null && deps.shouldStop?.()) result.stopped = "user";
    return result.stopped !== null;
  };

  const saved = await deps.repo.list();
  // Left without samples by an import that lost the connection: not a duplicate, the file replaces it.
  const unfinishedIds = new Set(await deps.repo.unfinishedImports());
  const unfinished = createDuplicateIndex(saved.filter((a) => unfinishedIds.has(a.id)).map((a) => ({ startedAt: a.started_at, distanceM: a.distance_m ?? 0 })));
  const seen = createDuplicateIndex<KnownWorkout>(
    saved.filter((a) => isOwnFile(a) && !unfinishedIds.has(a.id)).map((a) => ({ startedAt: a.started_at, distanceM: a.distance_m ?? 0, id: a.id, saving: null, title: a.title ?? null, rpe: a.rpe ?? null })),
  );

  let done = 0;
  let total = 0;
  const progress = (waitS: number | null = null) => deps.onProgress?.({ done, total, waitS });

  /** One countdown shared by all files in progress; false = stopped meanwhile. */
  let pause: Promise<boolean> | null = null;
  function pauseFor(seconds: number): Promise<boolean> {
    pause ??= (async () => {
      const from = Date.now();
      // The clock decides, not the number of naps: a browser stretches timers of a hidden tab to a minute.
      for (let s = seconds; s > 0; s = Math.min(s - 1, Math.ceil(seconds - (Date.now() - from) / 1000))) {
        if (stop()) return false;
        progress(s);
        await sleep(1000);
      }
      progress();
      return !stop();
    })().finally(() => {
      pause = null;
    });
    return pause;
  }

  /** Parses one file, waiting out the server's Retry-After. null = stopped meanwhile. */
  async function parseWithWait(input: ImportInput): Promise<ParsedActivity | null> {
    for (let limits = 0, failures = 0; ; ) {
      if (pause && !(await pause)) return null;
      try {
        return await deps.parse(input);
      } catch (error) {
        let seconds: number;
        if (error instanceof RateLimitedError) {
          if (limits++ >= MAX_RATE_RETRIES) throw new ActivityParseError("RATE_LIMITED");
          seconds = error.retryAfterS;
        } else if (error instanceof ConnectionError && failures < CONNECTION_RETRY_S.length) seconds = CONNECTION_RETRY_S[failures++]!;
        else throw error;
        if (!(await pauseFor(seconds))) return null;
      }
    }
  }

  async function save(data: ActivityImport): Promise<string> {
    const replaces = unfinished.find({ startedAt: data.startedAt, distanceM: data.totals.distanceM ?? 0 }) !== null;
    for (let failures = 0; ; failures++) {
      try {
        const { activity } = await (failures === 0 && !replaces ? deps.repo.addImported(data) : deps.repo.addImportedAgain(data));
        return activity.id;
      } catch (error) {
        if (saveErrorKind(error) !== "connection" || failures >= CONNECTION_RETRY_S.length) throw error;
        await sleep(CONNECTION_RETRY_S[failures]! * 1000);
      }
    }
  }

  const plan: ImportPlan = { files: [], garmin: [], health: false, failures: result.unreadable };
  for (const file of picked) {
    if (/\.zip$/i.test(file.name)) await planArchive(file.name, file, 0, inflate, plan);
    else if (file.size > MAX_ACTIVITY_FILE_MB * 1024 * 1024) result.unreadable.push({ name: file.name, code: "TOO_BIG" });
    else plan.files.push({ name: file.name, kind: fileKind(file.name), meta: null, load: async () => file.read(0, file.size) });
  }
  if (plan.files.length > MAX_BATCH_FILES) result.unreadable.push({ name: picked[0]!.name, code: "TOO_MANY_FILES" });
  result.health = plan.health;
  const garmin = garminActivityIndex(plan.garmin);
  const queue = plan.files.slice(0, MAX_BATCH_FILES).sort((a, b) => priority(a.kind) - priority(b.kind));
  total = queue.length;
  progress();

  /** A second copy of a known workout: only blanks are filled, nothing the user can already see changes. */
  async function duplicate(known: KnownWorkout, title: string | null, rpe: number | null): Promise<void> {
    result.duplicates++;
    if ((known.title !== null || title === null) && (known.rpe !== null || rpe === null)) return;
    await known.saving;
    const patch: { title?: string; rpe?: number } = {};
    if (known.title === null && title !== null) patch.title = title;
    if (known.rpe === null && rpe !== null) patch.rpe = rpe;
    const fields = Object.keys(patch) as FilledWorkout["fields"];
    if (known.id === null || fields.length === 0) return;
    await deps.repo.update(known.id, patch);
    Object.assign(known, patch);
    result.filled.push({ id: known.id, fields });
  }

  /** Files that failed on the connection since the last successful save. */
  let lost: ImportFailure[] = [];

  /** false = stopped before this file was handled. */
  async function importOne(item: QueuedFile): Promise<boolean> {
    const input = await unwrapGzip({ name: item.name, bytes: await item.load() }, gunzip);
    if (isZipBytes(input.bytes)) throw new ZipError("METHOD");
    const listed = (startedAt: string) => {
      const own = garmin.find(startedAt);
      return { name: item.meta?.name ?? own?.name ?? null, sport: item.meta?.sport ?? own?.sport ?? null, rpe: own?.rpe ?? null };
    };
    if (detectActivityFile(input.name, input.bytes) === "fit") {
      const peek = peekFit(input.bytes);
      if (peek && peek.type !== null && peek.type !== FIT_TYPE_ACTIVITY) {
        result.skipped++;
        return true;
      }
      const known = peek?.startedAt ? seen.find({ startedAt: peek.startedAt, distanceM: peek.distanceM ?? 0 }) : null;
      if (peek?.startedAt && known) {
        const meta = listed(peek.startedAt);
        await duplicate(known, meta.name, peek.rpe ?? meta.rpe);
        return true;
      }
    }
    const parsed = await parseWithWait(input);
    if (parsed === null) return false;
    const meta = listed(parsed.startedAt);
    const data = prepareImport({ ...applyStravaMeta(parsed, meta), rpe: parsed.rpe ?? meta.rpe });
    const fingerprint = { startedAt: data.startedAt, distanceM: data.totals.distanceM ?? 0 };
    const known = seen.find(fingerprint);
    if (known) {
      await duplicate(known, data.title, data.rpe);
      return true;
    }
    const writing = save(data);
    const entry: KnownWorkout = { ...fingerprint, id: null, saving: writing.catch(() => null), title: data.title, rpe: data.rpe };
    seen.add(entry);
    try {
      entry.id = await writing;
    } catch (error) {
      seen.remove(entry);
      throw error;
    }
    result.added.push(entry.id);
    lost = []; // only a real save proves the network is back; skipped files never touch it
    if (data.rpe !== null) result.rated++;
    return true;
  }

  async function worker(): Promise<void> {
    while (!stop()) {
      const item = queue.shift();
      if (!item) return;
      try {
        if (!(await importOne(item))) return;
      } catch (error) {
        const kind = saveErrorKind(error);
        if (kind === "session" || kind === "storage") {
          result.stopped ??= kind;
          return;
        }
        if (isConnection(error)) {
          const failure = { name: item.name, code: "CONNECTION" };
          lost.push(failure);
          result.unreadable.push(failure);
          if (lost.length >= MAX_CONNECTION_FAILURES) {
            // The network is gone, so these files are not bad: they wait for the next run with all the others.
            result.unreadable = result.unreadable.filter((f) => !lost.includes(f));
            result.stopped ??= "connection";
            return;
          }
        } else if (error instanceof ActivityParseError && error.code === "NOT_ACTIVITY") result.skipped++;
        else result.unreadable.push({ name: item.name, code: failureCode(error) });
      }
      done++;
      progress();
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, deps.parallel ?? 1) }, worker));
  return result;
}

function fileKind(name: string): ActivityFileKind | null {
  const kind = activityPathKind(name)?.kind ?? null;
  return kind === "zip" ? null : kind;
}
