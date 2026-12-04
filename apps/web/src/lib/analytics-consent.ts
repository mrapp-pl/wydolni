// Zgoda na statystyki odwiedzin (art. 399 PKE) — Google Analytics 4 na stronach publicznych (decyzja z 4.12.2026).
// Fail-closed: bez identyfikatora GA na produkcji (`gaMeasurementId`) nie ma banera ani skryptu, nic nie zapisujemy.
// Decyzja z banera (albo z Ustawień) żyje w localStorage 12 miesięcy; potem baner wraca. Klucz ma prefiks `wydolni:`,
// więc „Usuń dane” czyści też ten wybór.

import { gaMeasurementId } from "./google-analytics";

export const ANALYTICS_CONSENT_KEY = "wydolni:analytics-consent";
/** Podbij przy zmianie treści banera — stara decyzja przestaje obowiązywać i baner wraca. */
export const ANALYTICS_CONSENT_VERSION = 2;
/** Decyzję pamiętamy 12 miesięcy (zgoda i odmowa), potem pytamy ponownie. */
export const ANALYTICS_CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export type AnalyticsConsent = { granted: boolean; at: string; version: number };

/** Flaga serwera (layout, stopka, Ustawienia): statystyki działają tylko z GA skonfigurowanym na produkcji. */
export const analyticsEnabled = () => gaMeasurementId() !== null;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
let cachedRaw: string | null = null;
let cached: AnalyticsConsent | null = null;

function parse(raw: string | null): AnalyticsConsent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<AnalyticsConsent>;
    if (typeof value.granted !== "boolean" || typeof value.at !== "string" || value.version !== ANALYTICS_CONSENT_VERSION) return null;
    if (Number.isNaN(Date.parse(value.at))) return null;
    return { granted: value.granted, at: value.at, version: value.version };
  } catch {
    return null;
  }
}

/** Czy decyzja jest jeszcze ważna (nie starsza niż 12 miesięcy). */
export function consentIsCurrent(consent: AnalyticsConsent, now: Date = new Date()): boolean {
  return now.getTime() - Date.parse(consent.at) <= ANALYTICS_CONSENT_MAX_AGE_MS;
}

/**
 * Zapisana decyzja (null = brak decyzji, decyzja dla starej treści albo starsza niż 12 miesięcy).
 * Ta sama referencja, dopóki klucz się nie zmieni (wymóg `useSyncExternalStore`).
 */
export function readAnalyticsConsent(now: Date = new Date()): AnalyticsConsent | null {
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
  return cached && consentIsCurrent(cached, now) ? cached : null;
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
  settingsOpen = false;
  notify();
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

// „Ustawienia cookies” w stopce otwierają baner ponownie (zmiana albo wycofanie zgody).
let settingsOpen = false;

export const readCookieSettingsOpen = () => settingsOpen;

export function openCookieSettings(): void {
  settingsOpen = true;
  notify();
}

export function closeCookieSettings(): void {
  settingsOpen = false;
  notify();
}

/** Czy wolno uruchomić statystyki: analityka włączona (GA skonfigurowane) i wyraźna zgoda odwiedzającego. */
export function analyticsAllowed(enabled: boolean, consent: AnalyticsConsent | null | undefined): boolean {
  return enabled && consent?.granted === true;
}
