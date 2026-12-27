import "server-only";
import { z } from "zod";
import { parseFit } from "@wydolni/core/activity-fit";
import { parseActivityFile } from "@wydolni/core/activity-import";
import { ActivityParseError } from "@wydolni/core/activity-model";
import { readLimited } from "@wydolni/core/body-limit";
import { clientKey, createRateLimiter } from "@wydolni/core/rate-limit";
import { serverClient } from "@/lib/supabase/server";

// Dekodowanie plików FIT na serwerze: licencja Garmin FIT SDK (pkt 2c) nie pozwala udostępniać SDK
// osobom trzecim, więc jego kod nie może trafić do przeglądarki. Plik czytamy w pamięci, nie zapisujemy
// i nie logujemy (to dane o zdrowiu i trasie). Odpowiedź: ParsedActivity albo { error: kod }.

// Trasa dostaje głównie FIT (zwykle < 2 MB; GPX i TCX parsuje przeglądarka), a Vercel i tak ucina ciało żądania
// na 4,5 MB — 10 MB (jak limit trasy startu i kalkulatora GPX) wystarcza z zapasem. Ogólny limit importu
// (MAX_ACTIVITY_FILE_MB = 30) dotyczy parsowania na urządzeniu użytkownika, nie naszego serwera.
const MAX_BYTES = 10 * 1024 * 1024;
// Trasa jest publiczna, a parsowanie kosztuje procesor — 20 plików na minutę na adres (klucza nie logujemy).
const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });
// Zalogowany użytkownik importuje całą historię (archiwum Garmin/Strava, tysiące FIT) — liczymy mu limit na konto,
// nie na adres: 200 plików na minutę (ok. 3000 plików w kwadrans zamiast 2,5 h). Identyfikatora nie logujemy.
const accountLimiter = createRateLimiter({ limit: 200, windowMs: 60_000 });

/** Id zalogowanego użytkownika z ciasteczka sesji (weryfikacja JWT) albo null — bez sieci, gdy sesji brak. */
async function signedInUserId(): Promise<string | null> {
  try {
    const supabase = await serverClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    return typeof sub === "string" && sub.length > 0 ? sub : null;
  } catch {
    return null;
  }
}
const fileName = z.string().trim().min(1).max(255).catch("trening.fit");

// Parsowanie pliku ≤ 10 MB trwa ułamek sekundy; krótki limit czasu ucina ewentualny przypadek patologiczny.
export const maxDuration = 15;

export async function POST(request: Request) {
  const userId = await signedInUserId();
  const active = userId ? accountLimiter : limiter;
  const key = userId ? `u:${userId}` : clientKey(request.headers);
  const now = Date.now();
  if (!active.allow(key, now)) {
    // Import wielu plików (archiwum Garmin/Strava) czeka po stronie przeglądarki dokładnie tyle, ile trzeba.
    const retryAfter = Math.max(1, Math.ceil(active.retryAfterMs(key, now) / 1000));
    return Response.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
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
