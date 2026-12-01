import "server-only";
import { z } from "zod";
import { parseFit } from "@wydolni/core/activity-fit";
import { MAX_ACTIVITY_FILE_MB, parseActivityFile } from "@wydolni/core/activity-import";
import { ActivityParseError } from "@wydolni/core/activity-model";
import { readLimited } from "@wydolni/core/body-limit";
import { clientKey, createRateLimiter } from "@wydolni/core/rate-limit";

// Dekodowanie plików FIT na serwerze: licencja Garmin FIT SDK (pkt 2c) nie pozwala udostępniać SDK
// osobom trzecim, więc jego kod nie może trafić do przeglądarki. Plik czytamy w pamięci, nie zapisujemy
// i nie logujemy (to dane o zdrowiu i trasie). Odpowiedź: ParsedActivity albo { error: kod }.

const MAX_BYTES = MAX_ACTIVITY_FILE_MB * 1024 * 1024;
// Trasa jest publiczna, a plik do 30 MB kosztuje procesor — 20 plików na minutę na adres (klucza nie logujemy).
const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });
const fileName = z.string().trim().min(1).max(255).catch("trening.fit");

export async function POST(request: Request) {
  if (!limiter.allow(clientKey(request.headers), Date.now())) {
    return Response.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES) return Response.json({ error: "TOO_BIG" }, { status: 413 });

  const name = fileName.parse(new URL(request.url).searchParams.get("name") ?? undefined);
  // Content-Length bywa nieobecny (chunked) — limit pilnujemy w trakcie czytania, nie po wczytaniu całości.
  const bytes = await readLimited(request.body, MAX_BYTES);
  if (!bytes) return Response.json({ error: "TOO_BIG" }, { status: 413 });

  try {
    return Response.json(parseActivityFile(name, bytes, { parseFit }));
  } catch (error) {
    const code = error instanceof ActivityParseError ? error.code : "CORRUPT";
    return Response.json({ error: code }, { status: 422 });
  }
}
