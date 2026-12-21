import { describe, expect, it } from "vitest";
import { ANALYTICS_CONSENT_VERSION, type AnalyticsConsent } from "./analytics-consent";
import {
  GA_CONSENT_DEFAULT,
  calculatorIdFromPath,
  ctaEventForHref,
  deleteGaCookies,
  gaEnable,
  gaEvent,
  gaGuardNavigation,
  gaMeasurementId,
  gaPageLocation,
  gaPageView,
  gaReferrer,
  gaRevoke,
  isGaTrackedPath,
  parseGaMeasurementId,
  shouldLoadGa,
  type GaWindow,
} from "./google-analytics";

const O = "https://www.wydolni.pl";
const ID = "G-AB12CD34EF";
const yes: AnalyticsConsent = { granted: true, at: "2026-12-04T10:00:00.000Z", version: ANALYTICS_CONSENT_VERSION };
const no: AnalyticsConsent = { ...yes, granted: false };

/** Wpisy kolejki gtag jako zwykłe tablice (gtag.js dostaje obiekty `arguments`). */
const queue = (w: GaWindow) => (w.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));

function cookieJar(initial: string) {
  const writes: string[] = [];
  const doc = {
    get cookie() {
      return initial;
    },
    set cookie(value: string) {
      writes.push(value);
    },
  };
  return { doc, writes };
}

describe("identyfikator GA i środowisko", () => {
  it("przyjmuje tylko identyfikator GA4 w formacie G-XXXXXXX", () => {
    expect(parseGaMeasurementId("G-AB12CD34EF")).toBe("G-AB12CD34EF");
    expect(parseGaMeasurementId("  g-ab12cd34ef ")).toBe("G-AB12CD34EF");
    for (const bad of [undefined, null, "", "G-", "G-12", "UA-12345-1", "GTM-ABC123", "G-AB12 CD34", "G-AB12;alert(1)", "AW-123456789"]) {
      expect(parseGaMeasurementId(bad), String(bad)).toBeNull();
    }
  });

  it("GA działa tylko na produkcji Vercel i tylko z poprawnym identyfikatorem (fail-closed)", () => {
    expect(gaMeasurementId({ vercelEnv: "production", measurementId: ID })).toBe(ID);
    expect(gaMeasurementId({ vercelEnv: "preview", measurementId: ID })).toBeNull();
    expect(gaMeasurementId({ vercelEnv: "development", measurementId: ID })).toBeNull();
    expect(gaMeasurementId({ vercelEnv: undefined, measurementId: ID })).toBeNull();
    expect(gaMeasurementId({ vercelEnv: "production", measurementId: "" })).toBeNull();
    expect(gaMeasurementId({ vercelEnv: "production", measurementId: undefined })).toBeNull();
    expect(gaMeasurementId({ vercelEnv: "production", measurementId: "UA-1-1" })).toBeNull();
  });
});

describe("strony, na których wolno liczyć odwiedziny", () => {
  it("strony publiczne: tak", () => {
    for (const path of ["/", "/kalkulatory", "/kalkulatory/tempo-czas-dystans", "/blog/jak-zaczac/", "/prywatnosc", "/szukaj?q=x", "/appka", "/embedy", "/w/tempo-czas-dystans"]) {
      expect(isGaTrackedPath(path), path).toBe(true);
    }
  });

  it("panel, redakcja, widżety, API, logowanie i rejestracja: nigdy", () => {
    for (const path of [
      "/app",
      "/app/",
      "/app/dziennik/7f3c2a10",
      "/app/trendy",
      "/admin",
      "/admin/szkic",
      "/embed",
      "/embed/kalkulator-tempa",
      "/api/ai/status",
      "/auth/callback",
      "/logowanie",
      "/logowanie/reset",
      "/logowanie/nowe-haslo",
      "/rejestracja",
      "/reset-hasla",
      "/nowe-haslo",
      "/witaj",
    ]) {
      expect(isGaTrackedPath(path), path).toBe(false);
    }
  });

  it("ścieżka musi być bezwzględna", () => {
    expect(isGaTrackedPath("")).toBe(false);
    expect(isGaTrackedPath("kalkulatory")).toBe(false);
  });
});

describe("shouldLoadGa — decyzja o załadowaniu skryptu", () => {
  it("ładuje tylko przy komplecie: identyfikator + strona publiczna + zgoda", () => {
    expect(shouldLoadGa({ measurementId: ID, path: "/kalkulatory", consent: yes })).toBe(true);
  });

  it("bez identyfikatora (GA nieskonfigurowane albo nie produkcja) — nie", () => {
    expect(shouldLoadGa({ measurementId: null, path: "/kalkulatory", consent: yes })).toBe(false);
  });

  it("bez zgody, po odmowie albo przed odczytem decyzji — nie", () => {
    expect(shouldLoadGa({ measurementId: ID, path: "/kalkulatory", consent: null })).toBe(false);
    expect(shouldLoadGa({ measurementId: ID, path: "/kalkulatory", consent: undefined })).toBe(false);
    expect(shouldLoadGa({ measurementId: ID, path: "/kalkulatory", consent: no })).toBe(false);
  });

  it("na stronach niepublicznych — nie, nawet ze zgodą", () => {
    for (const path of ["/app/dziennik", "/admin", "/embed/prognoza-wyniku", "/logowanie", "/rejestracja", "/witaj", "/auth/callback"]) {
      expect(shouldLoadGa({ measurementId: ID, path, consent: yes }), path).toBe(false);
    }
    expect(shouldLoadGa({ measurementId: ID, path: null, consent: yes })).toBe(false);
  });
});

describe("adres wysyłany do GA", () => {
  it("tylko oczyszczona ścieżka strony publicznej: bez parametrów i fragmentu", () => {
    expect(gaPageLocation(`${O}/kalkulatory/tempo-czas-dystans?dystans=10&czas=50:00#wynik`)).toBe(`${O}/kalkulatory/tempo-czas-dystans`);
    expect(gaPageLocation(`${O}/szukaj?q=jan.kowalski@example.com`)).toBe(`${O}/szukaj`);
    expect(gaPageLocation(`${O}/w/strefy-tetna?hrmax=190&wiek=40`)).toBe(`${O}/w/strefy-tetna`);
    expect(gaPageLocation(`${O}/`)).toBe(`${O}/`);
  });

  it("strony niepubliczne i złe adresy → null (nic nie wysyłamy)", () => {
    expect(gaPageLocation(`${O}/app/dziennik/7f3c2a10-1111-4222-8333-944455556666`)).toBeNull();
    expect(gaPageLocation(`${O}/logowanie?dalej=%2Fapp`)).toBeNull();
    expect(gaPageLocation(`${O}/auth/callback?code=abc`)).toBeNull();
    expect(gaPageLocation("nie-adres")).toBeNull();
  });

  it("strona odsyłająca: nasza publiczna — oczyszczona, nasza niepubliczna i obca — sam origin", () => {
    expect(gaReferrer(`${O}/blog/x?utm=1`, O)).toBe(`${O}/blog/x`);
    expect(gaReferrer(`${O}/app/dziennik/123`, O)).toBe(`${O}/`);
    expect(gaReferrer("https://www.google.com/search?q=wydolni+jan+kowalski", O)).toBe("https://www.google.com/");
    expect(gaReferrer("", O)).toBe("");
    expect(gaReferrer("android-app://com.google", O)).toBe("");
  });
});

describe("gtag: Consent Mode v2", () => {
  it("odmowa domyślna (wszystkie *_storage) przed konfiguracją; po zgodzie tylko analytics_storage", () => {
    const w: GaWindow = {};
    gaEnable(ID, w);
    const q = queue(w);
    expect(q[0]).toEqual(["consent", "default", GA_CONSENT_DEFAULT]);
    expect(Object.values(GA_CONSENT_DEFAULT).every((v) => v === "denied")).toBe(true);
    expect(Object.keys(GA_CONSENT_DEFAULT)).toEqual(
      expect.arrayContaining(["ad_storage", "analytics_storage", "functionality_storage", "personalization_storage", "security_storage", "ad_user_data", "ad_personalization"]),
    );
    expect(q[1]).toEqual(["consent", "update", { analytics_storage: "granted" }]);
    const configIndex = q.findIndex((e) => e[0] === "config");
    expect(configIndex).toBeGreaterThan(1);
    expect(q[configIndex]).toEqual([
      "config",
      ID,
      expect.objectContaining({ send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false }),
    ]);
    expect(w["ga-disable-G-AB12CD34EF"]).toBe(false);
    // sygnały reklamowe (ad_*) nigdy nie dostają zgody
    const updates = q.filter((e) => e[0] === "consent" && e[1] === "update");
    expect(updates.every((e) => !JSON.stringify(e[2]).includes("ad_"))).toBe(true);
  });

  it("kolejka zawiera obiekty `arguments`, jak oczekuje gtag.js", () => {
    const w: GaWindow = {};
    gaEnable(ID, w);
    expect(Object.prototype.toString.call(w.dataLayer?.[0])).toBe("[object Arguments]");
  });

  it("ponowne włączenie nie dubluje konfiguracji", () => {
    const w: GaWindow = {};
    gaEnable(ID, w);
    gaEnable(ID, w);
    expect(queue(w).filter((e) => e[0] === "config")).toHaveLength(1);
  });

  it("odsłona z oczyszczonym adresem, także jako parametr globalny", () => {
    const w: GaWindow = {};
    gaEnable(ID, w);
    gaPageView(w, { location: `${O}/blog`, referrer: "", title: "Blog" });
    const params = { page_location: `${O}/blog`, page_referrer: "", page_title: "Blog" };
    const q = queue(w);
    expect(q.at(-2)).toEqual(["set", params]);
    expect(q.at(-1)).toEqual(["event", "page_view", params]);
  });

  it("odsłona bez załadowanego gtag — nic", () => {
    const w: GaWindow = {};
    gaPageView(w, { location: `${O}/blog`, referrer: "", title: "Blog" });
    expect(w.dataLayer).toBeUndefined();
  });

  it("wycofanie: odmowa analytics_storage, wyłączenie wysyłki i usunięcie cookies _ga*", () => {
    const w: GaWindow = {};
    gaEnable(ID, w);
    const { doc, writes } = cookieJar("_ga=GA1.1.1.1; _ga_AB12CD34EF=GS1.1; wydolni-theme=dark; sb-auth=x");
    gaRevoke(ID, w, doc, "www.wydolni.pl");
    expect(queue(w).at(-1)).toEqual(["consent", "update", { analytics_storage: "denied" }]);
    expect(w["ga-disable-G-AB12CD34EF"]).toBe(true);
    expect(writes).toContain("_ga=; Max-Age=0; path=/");
    expect(writes).toContain("_ga=; Max-Age=0; path=/; domain=.wydolni.pl");
    expect(writes).toContain("_ga=; Max-Age=0; path=/; domain=.www.wydolni.pl");
    expect(writes).toContain("_ga_AB12CD34EF=; Max-Age=0; path=/; domain=.wydolni.pl");
    expect(writes.some((c) => c.startsWith("wydolni-theme") || c.startsWith("sb-auth"))).toBe(false);
  });

  it("bez cookies GA w przeglądarce nic nie usuwamy", () => {
    const { doc, writes } = cookieJar("a=1; b=2");
    expect(deleteGaCookies(doc, "localhost")).toEqual([]);
    expect(writes).toEqual([]);
  });
});

describe("osłona nawigacji (instrumentation-client)", () => {
  const win = (): GaWindow & { location: { origin: string } } => ({ location: { origin: O } });

  it("przejście do panelu wstrzymuje działające GA przed zmianą adresu", () => {
    const w = win();
    gaEnable(ID, w);
    gaGuardNavigation("/app/dziennik", w);
    expect(w["ga-disable-G-AB12CD34EF"]).toBe(true);
  });

  it("przejście między stronami publicznymi niczego nie zmienia", () => {
    const w = win();
    gaEnable(ID, w);
    gaGuardNavigation(`${O}/blog?x=1`, w);
    expect(w["ga-disable-G-AB12CD34EF"]).toBe(false);
  });

  it("bez załadowanego GA — nic", () => {
    const w = win();
    gaGuardNavigation("/app", w);
    expect(Object.keys(w)).toEqual(["location"]);
  });
});

describe("zdarzenia", () => {
  it("identyfikator kalkulatora tylko z adresu kalkulatora albo narzędzia", () => {
    expect(calculatorIdFromPath("/kalkulatory/tempo-czas-dystans")).toBe("tempo-czas-dystans");
    expect(calculatorIdFromPath("/narzedzia/negative-split?x=1#a")).toBe("negative-split");
    expect(calculatorIdFromPath("/kalkulatory")).toBeNull();
    expect(calculatorIdFromPath("/poradniki/wzor-riegela")).toBeNull();
    expect(calculatorIdFromPath("/kalkulatory/a/b")).toBeNull();
    expect(calculatorIdFromPath("/kalkulatory/Z%C5%82y")).toBeNull();
  });

  it("kliknięcia w linki: rejestracja, logowanie, aplikacja; inne i obce — nic", () => {
    expect(ctaEventForHref(`${O}/rejestracja`, O)).toBe("sign_up_click");
    expect(ctaEventForHref("/logowanie", O)).toBe("login_click");
    expect(ctaEventForHref("/logowanie/reset", O)).toBeNull();
    expect(ctaEventForHref("/app", O)).toBe("open_app_click");
    expect(ctaEventForHref("/app/plan?x=1", O)).toBe("open_app_click");
    expect(ctaEventForHref("/aplikacja", O)).toBeNull();
    expect(ctaEventForHref("/kalkulatory", O)).toBeNull();
    expect(ctaEventForHref("https://example.com/app", O)).toBeNull();
  });

  it("wysyła tylko dozwolone zdarzenia z bezpiecznym identyfikatorem; bez gtag — nic", () => {
    const w: GaWindow = {};
    expect(gaEvent(w, "calculator_use", { calculator_id: "tempo" })).toBe(false);
    gaEnable(ID, w);
    expect(gaEvent(w, "calculator_use", { calculator_id: "tempo-czas-dystans" })).toBe(true);
    expect(gaEvent(w, "login_click")).toBe(true);
    expect(gaEvent(w, "calculator_use", { calculator_id: "jan@kowalski.pl" })).toBe(false);
    expect(gaEvent(w, "purchase" as never)).toBe(false);
    const events = queue(w).filter((e) => e[0] === "event");
    expect(events).toEqual([
      ["event", "calculator_use", { transport_type: "beacon", calculator_id: "tempo-czas-dystans" }],
      ["event", "login_click", { transport_type: "beacon" }],
    ]);
  });
});
