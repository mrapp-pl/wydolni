// Google Analytics 4 (decyzja właściciela z 4.12.2026): tylko strony publiczne i tylko za zgodą odwiedzającego.
// Skrypt `gtag.js` ładujemy dopiero, gdy jednocześnie: wdrożenie produkcyjne (VERCEL_ENV), poprawny identyfikator
// w NEXT_PUBLIC_GA_MEASUREMENT_ID, strona publiczna (nigdy panel, redakcja, widżety, logowanie i rejestracja) oraz
// zgoda z banera. Consent Mode v2: wszystkie `*_storage` domyślnie „denied”, po zgodzie tylko `analytics_storage`.
// Do Google trafia wyłącznie oczyszczony adres strony (`analyticsUrl`: bez parametrów, fragmentu i identyfikatorów).

import { analyticsUrl } from "@wydolni/core/analytics-url";
import type { AnalyticsConsent } from "./analytics-consent";

/** Identyfikator strumienia GA4, np. `G-AB12CD34EF`. */
export const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{4,16}$/;

/** Ścieżki bez GA: panel i redakcja, widżety do osadzenia, API, logowanie, rejestracja i powroty z e-maili. */
export const GA_EXCLUDED_PREFIXES = [
  "/app",
  "/admin",
  "/embed",
  "/api",
  "/auth",
  "/logowanie",
  "/rejestracja",
  "/reset-hasla",
  "/nowe-haslo",
  "/witaj",
] as const;

/** Domyślnie (przed zgodą) wszystko odmówione — także zapis w przeglądarce. */
export const GA_CONSENT_DEFAULT = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied",
  functionality_storage: "denied",
  personalization_storage: "denied",
  security_storage: "denied",
} as const;

/** Po zgodzie: tylko statystyki. Sygnały reklamowe (`ad_*`) zostają odmówione. */
export const GA_CONSENT_GRANTED = { analytics_storage: "granted" } as const;
export const GA_CONSENT_DENIED = { analytics_storage: "denied" } as const;

/** Ważność cookies `_ga` = ważność zgody (12 miesięcy) zamiast domyślnych 2 lat. */
export const GA_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export const GA_SCRIPT_URL = "https://www.googletagmanager.com/gtag/js";

/** Poprawny identyfikator GA4 albo null (puste, literówka, identyfikator Universal Analytics `UA-…`). */
export function parseGaMeasurementId(raw: string | undefined | null): string | null {
  const id = raw?.trim().toUpperCase() ?? "";
  return GA_MEASUREMENT_ID_PATTERN.test(id) ? id : null;
}

/**
 * Identyfikator GA do użycia albo null (GA wyłączone). Czytane na serwerze (layout, stopka): tylko wdrożenie
 * produkcyjne Vercel — podglądy PR i praca lokalna nigdy nie ładują GA ani nie pokazują banera.
 */
export function gaMeasurementId(
  env: { vercelEnv?: string; measurementId?: string } = {
    vercelEnv: process.env.VERCEL_ENV,
    measurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
  },
): string | null {
  if (env.vercelEnv !== "production") return null;
  return parseGaMeasurementId(env.measurementId);
}

const isPrefix = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** Czy ścieżka to strona publiczna, na której wolno liczyć odwiedziny w GA. */
export function isGaTrackedPath(path: string): boolean {
  if (!path.startsWith("/")) return false;
  const clean = (path.split(/[?#]/)[0] ?? "").replace(/\/+$/, "") || "/";
  return !GA_EXCLUDED_PREFIXES.some((prefix) => isPrefix(clean, prefix));
}

/** Decyzja „czy załadować GA”: skonfigurowane + strona publiczna + wyraźna, ważna zgoda. */
export function shouldLoadGa(input: {
  measurementId: string | null;
  path: string | null | undefined;
  consent: AnalyticsConsent | null | undefined;
}): boolean {
  return input.measurementId !== null && !!input.path && isGaTrackedPath(input.path) && input.consent?.granted === true;
}

/** Adres strony dla GA: oczyszczony (`analyticsUrl`) i tylko dla stron publicznych; inaczej null (nie wysyłać). */
export function gaPageLocation(href: string): string | null {
  const url = analyticsUrl(href);
  if (!url) return null;
  return isGaTrackedPath(new URL(url).pathname) ? url : null;
}

/** Strona odsyłająca bez parametrów: nasza strona publiczna — oczyszczony adres; każda inna — sam origin. */
export function gaReferrer(referrer: string, ownOrigin: string): string {
  let parsed: URL;
  try {
    parsed = new URL(referrer);
  } catch {
    return "";
  }
  if (parsed.origin === ownOrigin) return gaPageLocation(referrer) ?? `${ownOrigin}/`;
  return parsed.protocol === "http:" || parsed.protocol === "https:" ? `${parsed.origin}/` : "";
}

// ── Przeglądarka ────────────────────────────────────────────────────────────────────────────────────────────────

type Gtag = (...args: unknown[]) => void;
export type GaWindow = {
  dataLayer?: unknown[];
  gtag?: Gtag;
  [disable: `ga-disable-${string}`]: boolean | undefined;
};

const disableKey = (id: string) => `ga-disable-${id}` as const;

/** Ustawia `gtag` (kolejka `dataLayer`) z odmową domyślną i — skoro jest zgoda — zgodą tylko na statystyki. */
export function gaEnable(id: string, w: GaWindow): void {
  w[disableKey(id)] = false;
  if (w.gtag) {
    w.gtag("consent", "update", GA_CONSENT_GRANTED);
    return;
  }
  const dataLayer = (w.dataLayer ??= []);
  w.gtag = function gtag() {
    // gtag.js czyta z kolejki obiekty `arguments` (nie tablice) — tak jak w oficjalnym fragmencie Google.
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
  w.gtag("consent", "default", GA_CONSENT_DEFAULT);
  w.gtag("consent", "update", GA_CONSENT_GRANTED);
  w.gtag("set", "ads_data_redaction", true);
  w.gtag("set", "url_passthrough", false);
  w.gtag("js", new Date());
  w.gtag("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: GA_COOKIE_MAX_AGE_SECONDS,
    cookie_flags: "SameSite=Lax;Secure",
  });
}

/** Odsłona z oczyszczonym adresem; `set` sprawia, że także zdarzenia automatyczne nie niosą pełnego adresu. */
export function gaPageView(w: GaWindow, page: { location: string; referrer: string; title: string }): void {
  if (!w.gtag) return;
  const params = { page_location: page.location, page_referrer: page.referrer, page_title: page.title };
  w.gtag("set", params);
  w.gtag("event", "page_view", params);
}

/** Wstrzymuje wysyłanie (strona spoza publicznych — skrypt raz załadowany zostaje w pamięci karty). */
export function gaPause(id: string, w: GaWindow): void {
  w[disableKey(id)] = true;
}

/** Wycofanie zgody: odmowa `analytics_storage`, zatrzymanie wysyłki i usunięcie cookies `_ga*`. */
export function gaRevoke(id: string, w: GaWindow, cookies: Pick<Document, "cookie">, hostname: string): void {
  w[disableKey(id)] = true;
  w.gtag?.("consent", "update", GA_CONSENT_DENIED);
  deleteGaCookies(cookies, hostname);
}

/** Usuwa cookies `_ga`, `_ga_<strumień>` (i inne `_ga*`) z bieżącej domeny i domen nadrzędnych. */
export function deleteGaCookies(document: Pick<Document, "cookie">, hostname: string): string[] {
  const names = document.cookie
    .split(";")
    .map((part) => part.split("=")[0]?.trim() ?? "")
    .filter((name) => /^_ga/.test(name));
  const labels = hostname.split(".");
  // GA zapisuje cookie na domenie najwyższego możliwego poziomu (np. `.wydolni.pl`), więc czyścimy każdy poziom.
  const domains = labels.length > 1 ? labels.slice(0, -1).map((_, i) => labels.slice(i).join(".")) : [];
  const deleted = new Set<string>();
  for (const name of new Set(names)) {
    document.cookie = `${name}=; Max-Age=0; path=/`;
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/; domain=.${domain}`;
    deleted.add(name);
  }
  return [...deleted];
}

/**
 * Przed nawigacją w aplikacji (instrumentation-client): wejście na stronę spoza publicznych wstrzymuje GA, zanim
 * zmieni się adres — także automatyczne odsłony z historii przeglądarki nie zobaczą panelu.
 */
export function gaGuardNavigation(url: string, w: GaWindow & { location: { origin: string } }): void {
  const id = activeGaId(w);
  if (!id) return;
  let path: string;
  try {
    path = new URL(url, w.location.origin).pathname;
  } catch {
    return;
  }
  if (!isGaTrackedPath(path)) gaPause(id, w);
}

/** Identyfikator załadowanego GA (z kolejki `config`), jeśli GA działa w tej karcie. */
function activeGaId(w: GaWindow): string | null {
  if (!w.gtag || !w.dataLayer) return null;
  for (const entry of w.dataLayer) {
    const args = entry as ArrayLike<unknown> | null;
    if (args && args[0] === "config" && typeof args[1] === "string") return args[1];
  }
  return null;
}
