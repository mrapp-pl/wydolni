import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_CONSENT_KEY,
  ANALYTICS_CONSENT_VERSION,
  analyticsAllowed,
  analyticsEnabled,
  closeCookieSettings,
  openCookieSettings,
  readAnalyticsConsent,
  readCookieSettingsOpen,
  subscribeAnalyticsConsent,
  writeAnalyticsConsent,
} from "./analytics-consent";

class MemoryStorage {
  data = new Map<string, string>();
  getItem = (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => void this.data.set(key, value);
}

let storage: MemoryStorage;
const windowStub = { localStorage: undefined as unknown, addEventListener: vi.fn(), removeEventListener: vi.fn() };

beforeEach(() => {
  storage = new MemoryStorage();
  windowStub.localStorage = storage;
  windowStub.addEventListener.mockReset();
  windowStub.removeEventListener.mockReset();
  vi.stubGlobal("window", windowStub);
  // zeruje pamięć podręczną modułu (cachedRaw) na pustym storage
  readAnalyticsConsent();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("analyticsEnabled / analyticsAllowed (fail-closed)", () => {
  it("włączone tylko z poprawnym identyfikatorem GA na produkcji Vercel", () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
    expect(analyticsEnabled()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-AB12CD34EF");
    expect(analyticsEnabled()).toBe(false);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(analyticsEnabled()).toBe(false);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(analyticsEnabled()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "UA-123-1");
    expect(analyticsEnabled()).toBe(false);
  });

  it("statystyki wymagają włączenia przez właściciela ORAZ zgody", () => {
    const yes = { granted: true, at: "2026-11-30T10:00:00.000Z", version: ANALYTICS_CONSENT_VERSION };
    expect(analyticsAllowed(true, yes)).toBe(true);
    expect(analyticsAllowed(false, yes)).toBe(false);
    expect(analyticsAllowed(true, { ...yes, granted: false })).toBe(false);
    expect(analyticsAllowed(true, null)).toBe(false);
    expect(analyticsAllowed(true, undefined)).toBe(false);
  });
});

describe("zapis i odczyt zgody", () => {
  it("brak decyzji = null", () => {
    expect(readAnalyticsConsent()).toBeNull();
  });

  it("zapisuje decyzję z czasem i wersją treści, a odczyt zwraca tę samą referencję", () => {
    writeAnalyticsConsent(true, new Date("2026-11-30T10:00:00Z"));
    const first = readAnalyticsConsent();
    expect(first).toEqual({ granted: true, at: "2026-11-30T10:00:00.000Z", version: ANALYTICS_CONSENT_VERSION });
    expect(readAnalyticsConsent()).toBe(first);
    expect(JSON.parse(storage.getItem(ANALYTICS_CONSENT_KEY) as string)).toEqual(first);
  });

  it("decyzja dla starej wersji treści albo uszkodzony zapis nie obowiązują", () => {
    storage.setItem(ANALYTICS_CONSENT_KEY, JSON.stringify({ granted: true, at: "2026-01-01T00:00:00Z", version: 0 }));
    expect(readAnalyticsConsent()).toBeNull();
    storage.setItem(ANALYTICS_CONSENT_KEY, "{nie json");
    expect(readAnalyticsConsent()).toBeNull();
    storage.setItem(ANALYTICS_CONSENT_KEY, JSON.stringify({ granted: "tak", at: 1, version: ANALYTICS_CONSENT_VERSION }));
    expect(readAnalyticsConsent()).toBeNull();
  });

  it("decyzja obowiązuje 12 miesięcy, potem baner wraca", () => {
    writeAnalyticsConsent(true, new Date("2026-01-10T10:00:00Z"));
    expect(readAnalyticsConsent(new Date("2026-12-04T10:00:00Z"))).toMatchObject({ granted: true });
    expect(readAnalyticsConsent(new Date("2027-01-10T09:00:00Z"))).toMatchObject({ granted: true });
    expect(readAnalyticsConsent(new Date("2027-01-11T10:00:00Z"))).toBeNull();
    // odmowa też wygasa (pytamy ponownie po roku)
    writeAnalyticsConsent(false, new Date("2025-11-01T10:00:00Z"));
    expect(readAnalyticsConsent(new Date("2026-12-04T10:00:00Z"))).toBeNull();
  });

  it("zapis z niepoprawną datą nie obowiązuje", () => {
    storage.setItem(ANALYTICS_CONSENT_KEY, JSON.stringify({ granted: true, at: "wczoraj", version: ANALYTICS_CONSENT_VERSION }));
    expect(readAnalyticsConsent()).toBeNull();
  });

  it("zablokowany storage: decyzja obowiązuje do odświeżenia strony", () => {
    windowStub.localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    writeAnalyticsConsent(false, new Date("2026-11-30T10:00:00Z"));
    expect(readAnalyticsConsent()).toMatchObject({ granted: false });
  });
});

describe("subskrypcja", () => {
  it("powiadamia o zapisie i po wypisaniu przestaje", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAnalyticsConsent(listener);
    writeAnalyticsConsent(true);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    writeAnalyticsConsent(false);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(windowStub.removeEventListener).toHaveBeenCalledWith("storage", windowStub.addEventListener.mock.calls[0]?.[1]);
  });

  it("reaguje na zdarzenie storage z innej karty tylko dla swojego klucza (lub czyszczenia)", () => {
    const listener = vi.fn();
    subscribeAnalyticsConsent(listener);
    const onStorage = windowStub.addEventListener.mock.calls[0]?.[1] as (e: { key: string | null }) => void;
    onStorage({ key: "inny" });
    expect(listener).not.toHaveBeenCalled();
    onStorage({ key: ANALYTICS_CONSENT_KEY });
    onStorage({ key: null });
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe("„Ustawienia cookies” — ponowne otwarcie banera", () => {
  it("otwarcie i zamknięcie powiadamia słuchaczy; decyzja zamyka ustawienia", () => {
    const listener = vi.fn();
    subscribeAnalyticsConsent(listener);
    expect(readCookieSettingsOpen()).toBe(false);
    openCookieSettings();
    expect(readCookieSettingsOpen()).toBe(true);
    closeCookieSettings();
    expect(readCookieSettingsOpen()).toBe(false);
    openCookieSettings();
    writeAnalyticsConsent(false);
    expect(readCookieSettingsOpen()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(4);
  });
});
