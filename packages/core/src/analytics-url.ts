// Adres strony wysyłany do statystyk odwiedzin (Vercel Web Analytics, bez cookies). Zasada: do statystyk trafia
// tylko ścieżka strony, nigdy parametry (tokeny logowania, `?dalej=`, wyszukiwania) ani identyfikatory rekordów
// użytkownika (aktywność, start, podopieczny, zaproszenie). Trasy logowania i redakcji nie są liczone wcale.

/** Trasy, których nie liczymy (powroty z e-maili z tokenami, panel redakcji, API). */
const SKIPPED_PREFIXES = ["/auth", "/admin", "/api", "/witaj", "/logowanie/nowe-haslo", "/embed"];

/** Segmenty panelu, po których następuje identyfikator rekordu użytkownika. */
const RECORD_SEGMENTS = new Set(["dziennik", "starty", "trener", "zaproszenie"]);

const isPrefix = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * Bezpieczny adres do statystyk albo null (nie wysyłać). Zostaje origin i ścieżka; parametry i fragment znikają,
 * a identyfikator rekordu w panelu zastępuje `[id]` (np. `/app/dziennik/[id]`).
 */
export function analyticsUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const path = parsed.pathname.replace(/\/+$/, "") || "/";
  if (SKIPPED_PREFIXES.some((prefix) => isPrefix(path, prefix))) return null;

  const segments = path.split("/");
  // ["", "app", "<moduł>", "<id>", ...] — identyfikator rekordu tylko w panelu.
  if (segments[1] === "app" && RECORD_SEGMENTS.has(segments[2] ?? "") && segments.length > 3) {
    segments[3] = "[id]";
    segments.length = 4;
  }
  return `${parsed.origin}${segments.join("/") || "/"}`;
}
