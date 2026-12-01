// Zgoda na statystyki odwiedzin (art. 399 PKE) — infrastruktura fail-closed. Dziś Serwis nie ma żadnej analityki:
// dopóki `ANALYTICS_ENABLED` ≠ "true", nie ma banera, nic nie zapisujemy i `analyticsAllowed` zwraca false.
// Gdy właściciel włączy analitykę: skrypt statystyk ładujemy tylko, gdy `analyticsAllowed(true, zgoda)` (zgoda
// wyrażona w banerze albo w Ustawieniach). Klucz ma prefiks `wydolni:`, więc „Usuń dane” czyści też ten wybór.

export const ANALYTICS_CONSENT_KEY = "wydolni:analytics-consent";
/** Podbij przy zmianie treści banera — stara decyzja przestaje obowiązywać i baner wraca. */
export const ANALYTICS_CONSENT_VERSION = 1;

export type AnalyticsConsent = { granted: boolean; at: string; version: number };

/** Flaga serwera (czytana w komponentach serwerowych i przekazywana do klienta jako prop). */
export const analyticsEnabled = () => process.env.ANALYTICS_ENABLED === "true";

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: AnalyticsConsent | null = null;

function parse(raw: string | null): AnalyticsConsent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<AnalyticsConsent>;
    if (typeof value.granted !== "boolean" || typeof value.at !== "string" || value.version !== ANALYTICS_CONSENT_VERSION) return null;
    return { granted: value.granted, at: value.at, version: value.version };
  } catch {
    return null;
  }
}

/** Zapisana decyzja (null = brak decyzji albo decyzja dla starej treści). Ta sama referencja, dopóki klucz się nie zmieni. */
export function readAnalyticsConsent(): AnalyticsConsent | null {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
  } catch {
    raw = cachedRaw;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parse(raw);
  }
  return cached;
}

export function writeAnalyticsConsent(granted: boolean, now: Date = new Date()): void {
  const value: AnalyticsConsent = { granted, at: now.toISOString(), version: ANALYTICS_CONSENT_VERSION };
  const raw = JSON.stringify(value);
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, raw);
  } catch {
    // zablokowany storage — decyzja obowiązuje do odświeżenia strony
  }
  cachedRaw = raw;
  cached = value;
  listeners.forEach((listener) => listener());
}

export function subscribeAnalyticsConsent(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === ANALYTICS_CONSENT_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Czy wolno uruchomić statystyki: analityka włączona przez właściciela i wyraźna zgoda odwiedzającego. */
export function analyticsAllowed(enabled: boolean, consent: AnalyticsConsent | null | undefined): boolean {
  return enabled && consent?.granted === true;
}
