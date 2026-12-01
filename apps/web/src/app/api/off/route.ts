import type { NextRequest } from "next/server";
import { clientKey, createRateLimiter } from "@wydolni/core/rate-limit";
import { searchOff } from "@/lib/off-server";

// Pośrednik do publicznego API Open Food Facts (User-Agent, limity i pamięć wyników: lib/off-server.ts).
// Nie logujemy zapytań (to informacja o diecie).

// Trasa publiczna: jeden adres nie zajmie całego wspólnego limitu OFF (lib/off-server.ts) — 20 zapytań na minutę na adres
// (klucza nie logujemy). Limit liczymy przed wyszukiwaniem, więc skrypt nie omija go trafieniami w pamięci podręcznej.
const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });

export async function GET(request: NextRequest) {
  if (!limiter.allow(clientKey(request.headers), Date.now())) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2 || q.length > 100) {
    return Response.json({ error: "bad_query" }, { status: 400 });
  }
  const result = await searchOff(q);
  if (result.ok) return Response.json({ products: result.products }, { headers: { "Cache-Control": "private, max-age=300" } });
  return result.reason === "rate_limited"
    ? Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } })
    : Response.json({ error: "upstream" }, { status: 502 });
}
