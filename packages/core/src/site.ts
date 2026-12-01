// Adres kanoniczny serwisu — jedno miejsce prawdy dla web, mobile i agentów.
// Zmienne środowiskowe (NEXT_PUBLIC_SITE_URL, SITE_URL, EXPO_PUBLIC_SITE_URL) nadpisują go tylko w podglądach.

/** Kanoniczny adres serwisu (bez końcowego ukośnika). */
export const SITE_DEFAULT_URL = "https://www.wydolni.pl";

/** Hosty, które na produkcji przekierowują (308) na adres kanoniczny. */
export const SITE_REDIRECT_HOSTS = ["wydolni.vercel.app", "wydolni.pl"] as const;

/** Adres serwisu z nadpisania środowiskowego albo domyślny; bez końcowych ukośników, puste = domyślny. */
export function resolveSiteUrl(override?: string | null): string {
  const value = override?.trim().replace(/\/+$/, "");
  return value ? value : SITE_DEFAULT_URL;
}

/** Adres do stopki wydruku (#753): host bez protokołu + ścieżka strony, bez parametrów i fragmentu
 *  (żadnych znaczników śledzących). `path` zaczyna się od „/”; błędna ścieżka → sam host. */
export function printSiteUrl(path: string, override?: string | null): string {
  const host = resolveSiteUrl(override).replace(/^https?:\/\//, "");
  const clean = path.split(/[?#]/)[0]!.replace(/\/+$/, "");
  return clean.startsWith("/") ? `${host}${clean}` : host;
}
