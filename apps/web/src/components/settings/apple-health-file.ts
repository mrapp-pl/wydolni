import { MAX_APPLE_EXPORT_MB, createAppleHealthParser, findAppleExportEntry, type AppleHealthParseResult } from "@wydolni/core/apple-health-parser";
import { ZipError, listZipEntries, zipEntryRawData } from "@wydolni/core/activity-zip";

/** Largest file (ZIP or XML) we read; the compressed ZIP is held in memory, the XML is streamed. */
export const MAX_APPLE_FILE_MB = 600;

export type AppleFileErrorCode = "TOO_BIG" | "NO_EXPORT_XML" | "CORRUPT" | "UNSUPPORTED";

export class AppleFileError extends Error {
  readonly code: AppleFileErrorCode;
  constructor(code: AppleFileErrorCode) {
    super(code);
    this.name = "AppleFileError";
    this.code = code;
  }
}

const isZip = (head: Uint8Array) => head[0] === 0x50 && head[1] === 0x4b;

/** Feeds a byte stream through the chunked parser, never holding more than one chunk of text. Aborts above `maxBytes`. */
async function parseStream(stream: ReadableStream<Uint8Array>, maxBytes: number, onProgress?: (bytes: number) => void): Promise<AppleHealthParseResult> {
  const parser = createAppleHealthParser();
  const decoder = new TextDecoder("utf-8");
  const reader = stream.getReader();
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxBytes) throw new AppleFileError("TOO_BIG");
      parser.push(decoder.decode(value, { stream: true }));
      onProgress?.(total);
    }
    parser.push(decoder.decode());
  } finally {
    reader.releaseLock();
  }
  return parser.finish();
}

/** Reads `export.xml` or the ZIP exported by the Health app and parses it in chunks (the tab stays responsive). Nothing is sent anywhere. */
export async function parseAppleHealthFile(file: File, onProgress?: (fraction: number) => void): Promise<AppleHealthParseResult> {
  if (file.size > MAX_APPLE_FILE_MB * 1024 * 1024) throw new AppleFileError("TOO_BIG");
  const maxXml = MAX_APPLE_EXPORT_MB * 1024 * 1024;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  try {
    if (!isZip(head)) {
      const looksLikeXml = new TextDecoder().decode(await file.slice(0, 512).arrayBuffer()).trimStart().startsWith("<");
      if (!looksLikeXml) throw new AppleFileError("UNSUPPORTED");
      return await parseStream(file.stream(), maxXml, (b) => onProgress?.(Math.min(1, b / Math.max(file.size, 1))));
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const entry = findAppleExportEntry(listZipEntries(bytes));
    if (!entry) throw new AppleFileError("NO_EXPORT_XML");
    if (entry.size > maxXml) throw new AppleFileError("TOO_BIG");
    const raw = zipEntryRawData(bytes, entry);
    const source = entry.method === 0 ? new Blob([raw as BlobPart]).stream() : new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await parseStream(source, Math.min(maxXml, entry.size + 1), (b) => onProgress?.(Math.min(1, b / Math.max(entry.size, 1))));
  } catch (error) {
    if (error instanceof AppleFileError) throw error;
    if (error instanceof ZipError) throw new AppleFileError(error.code === "NOT_ZIP" ? "UNSUPPORTED" : "CORRUPT");
    throw new AppleFileError("CORRUPT");
  }
}
