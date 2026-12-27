import { ActivityParseError, type ActivityParseErrorCode, type ParsedActivity } from "@wydolni/core/activity-model";
import { detectActivityFile, parseActivityFile } from "@wydolni/core/activity-import";
import { retryAfterSeconds } from "@wydolni/core/rate-limit";
import { ConnectionError, RateLimitedError, unwrapGzip, type ImportInput } from "./batch-import";

/** A file that takes longer than this to upload and decode is retried, so a dead connection cannot hang the import. */
const PARSE_TIMEOUT_MS = 60_000;

/** The hosting platform cuts request and answer bodies at 4.5 MB, before or after our own route has run. */
const isTooBigForServer = (res: Response): boolean => res.status === 413 || (res.headers.get("x-vercel-error") ?? "").includes("PAYLOAD_TOO_LARGE");

/** FIT dekoduje serwer (licencja Garmin FIT SDK — patrz api/activities/parse); plik nie jest tam zapisywany. */
async function parseFitOnServer(input: ImportInput): Promise<ParsedActivity> {
  let res: Response;
  let body: ParsedActivity | { error: ActivityParseErrorCode };
  try {
    res = await fetch(`/api/activities/parse?name=${encodeURIComponent(input.name.split("/").pop() ?? input.name)}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: new Blob([input.bytes as BlobPart]),
      signal: AbortSignal.timeout(PARSE_TIMEOUT_MS),
    });
    // Limit serwera (FIT: 200 na minutę na konto, 20 bez logowania): import wielu plików czeka tyle, ile każe nagłówek Retry-After.
    if (res.status === 429) throw new RateLimitedError(retryAfterSeconds(res.headers.get("Retry-After"), Date.now()));
    if (isTooBigForServer(res)) throw new ActivityParseError("SERVER_TOO_BIG");
    if (res.status >= 500) throw new ConnectionError(true);
    body = (await res.json()) as ParsedActivity | { error: ActivityParseErrorCode };
  } catch (error) {
    if (error instanceof RateLimitedError || error instanceof ActivityParseError || error instanceof ConnectionError) throw error;
    throw new ConnectionError();
  }
  if ("error" in body) throw new ActivityParseError(body.error);
  return body;
}

/** Plik `.gz` (np. z folderu activities archiwum Stravy) najpierw rozpakowujemy w przeglądarce. */
export async function parseFile(packed: ImportInput): Promise<ParsedActivity> {
  const input = await unwrapGzip(packed);
  return detectActivityFile(input.name, input.bytes) === "fit" ? parseFitOnServer(input) : parseActivityFile(input.name, input.bytes);
}
