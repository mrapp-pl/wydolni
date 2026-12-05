// Turns whatever the user picked (activity files and Garmin "Export Your Data" archives) into a flat list of
// in-memory files. Everything stays on the device; the heavy lifting (ZIP parsing, limits) lives in `@wydolni/core`.

import { MAX_ACTIVITY_FILE_MB } from "@wydolni/core/activity-import";
import { ZipError, extractZipEntry, listZipEntries, planZipImport, type InflateRaw } from "@wydolni/core/activity-zip";

export interface ImportInput {
  name: string;
  bytes: Uint8Array;
}

export interface ImportFailure {
  name: string;
  code: string;
}

export interface ExpandedInputs {
  files: ImportInput[];
  failures: ImportFailure[];
}

/** Hard cap on activity files read from one batch (a full Garmin export has a few thousand at most). */
export const MAX_BATCH_FILES = 3000;
const MAX_ZIP_DEPTH = 2;

/** Browser inflate for raw DEFLATE data (ZIP entries). */
export const browserInflateRaw: InflateRaw = async (data) => {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** Maps a ZIP problem to one of the `journal.import.errors.*` codes. */
export function zipErrorCode(error: unknown): string {
  if (!(error instanceof ZipError)) return "CORRUPT";
  switch (error.code) {
    case "NOT_ZIP":
    case "TRUNCATED":
    case "CORRUPT":
      return "CORRUPT";
    case "TOO_BIG":
      return "TOO_BIG";
    default:
      return "ZIP_UNSUPPORTED";
  }
}

function isZip(name: string, bytes: Uint8Array): boolean {
  return /\.zip$/i.test(name) && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

async function expandOne(item: ImportInput, inflate: InflateRaw, depth: number, out: ExpandedInputs): Promise<void> {
  if (!isZip(item.name, item.bytes)) {
    if (item.bytes.length > MAX_ACTIVITY_FILE_MB * 1024 * 1024) out.failures.push({ name: item.name, code: "TOO_BIG" });
    else out.files.push(item);
    return;
  }
  if (depth >= MAX_ZIP_DEPTH) {
    out.failures.push({ name: item.name, code: "ZIP_UNSUPPORTED" });
    return;
  }
  try {
    const plan = planZipImport(listZipEntries(item.bytes));
    for (const planned of plan.files) {
      if (out.files.length >= MAX_BATCH_FILES) {
        out.failures.push({ name: item.name, code: "ZIP_UNSUPPORTED" });
        return;
      }
      const name = `${item.name}/${planned.entry.name}`;
      try {
        const bytes = await extractZipEntry(item.bytes, planned.entry, inflate);
        await expandOne({ name, bytes }, inflate, depth + 1, out);
      } catch (error) {
        out.failures.push({ name, code: zipErrorCode(error) });
      }
    }
  } catch (error) {
    out.failures.push({ name: item.name, code: zipErrorCode(error) });
  }
}

/** Expands archives (one nested level) and keeps plain files as they are. Never throws. */
export async function expandInputs(inputs: readonly ImportInput[], inflate: InflateRaw = browserInflateRaw): Promise<ExpandedInputs> {
  const out: ExpandedInputs = { files: [], failures: [] };
  for (const input of inputs) await expandOne(input, inflate, 0, out);
  return out;
}

export interface BatchTally {
  added: string[];
  duplicates: number;
  unreadable: ImportFailure[];
}
