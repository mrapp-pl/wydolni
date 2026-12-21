"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useAnalyticsConsent } from "@/components/legal/useAnalyticsConsent";
import type { AnalyticsConsent } from "@/lib/analytics-consent";
import {
  GA_SCRIPT_URL,
  calculatorIdFromPath,
  ctaEventForHref,
  gaEnable,
  gaEvent,
  isCalculatorField,
  gaPageLocation,
  gaPageView,
  gaPause,
  gaReferrer,
  gaRevoke,
  shouldLoadGa,
  type GaWindow,
} from "@/lib/google-analytics";

const gaWindow = () => window as unknown as GaWindow;

/**
 * Google Analytics 4 — tylko strony publiczne i tylko po zgodzie z banera (decyzje: `lib/google-analytics.ts`).
 * Layout renderuje ten komponent wyłącznie z poprawnym identyfikatorem na produkcji.
 */
export function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  const consent = useAnalyticsConsent();
  // Na serwerze i przy hydracji nic: ścieżkę (usePathname) czytamy dopiero w przeglądarce, więc komponent
  // w układzie głównym nie czyni stron dynamicznymi (ten sam wzorzec co WebAnalytics / Vercel Analytics).
  if (consent === undefined) return null;
  return (
    <Suspense fallback={null}>
      <GoogleAnalyticsTracker measurementId={measurementId} consent={consent} />
    </Suspense>
  );
}

function GoogleAnalyticsTracker({ measurementId, consent }: { measurementId: string; consent: AnalyticsConsent | null }) {
  const pathname = usePathname();
  const granted = consent?.granted === true;
  const load = shouldLoadGa({ measurementId, path: pathname, consent });
  const lastLocation = useRef<string | null>(null);

  useEffect(() => {
    const w = gaWindow();
    if (!granted) {
      // Brak albo wycofanie zgody: odmowa, zatrzymanie wysyłki i usunięcie cookies `_ga*`.
      gaRevoke(measurementId, w, document, window.location.hostname);
      lastLocation.current = null;
      return;
    }
    if (!load) {
      // Panel, logowanie, widżety: skrypt (jeśli był) zostaje w pamięci karty, ale niczego nie wysyła.
      gaPause(measurementId, w);
      lastLocation.current = null;
      return;
    }
    const location = gaPageLocation(window.location.href);
    if (!location || location === lastLocation.current) return;
    gaEnable(measurementId, w);
    const referrer = lastLocation.current ?? gaReferrer(document.referrer, window.location.origin);
    gaPageView(w, { location, referrer, title: document.title });
    lastLocation.current = location;
  }, [measurementId, granted, load, pathname]);

  // Zdarzenia: pierwsze wpisanie w kalkulatorze na danej stronie oraz kliknięcia w linki do konta i aplikacji.
  // Nasłuch na całym dokumencie (faza przechwytywania): jedno miejsce zamiast zmian w ~100 kalkulatorach, a zdarzenie
  // kliknięcia trafia do kolejki, zanim nawigacja do panelu wstrzyma GA (gaGuardNavigation).
  useEffect(() => {
    if (!load) return;
    const w = gaWindow();
    const calculatorId = calculatorIdFromPath(window.location.pathname);
    let used = false;
    const onField = (event: Event) => {
      if (used || !calculatorId || !isCalculatorField(event.target as Element | null)) return;
      used = true;
      gaEvent(w, "calculator_use", { calculator_id: calculatorId });
    };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      const name = link ? ctaEventForHref(link.href, window.location.origin) : null;
      if (name) gaEvent(w, name);
    };
    document.addEventListener("input", onField, true);
    document.addEventListener("change", onField, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("input", onField, true);
      document.removeEventListener("change", onField, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [load, pathname]);

  return load ? <Script id="ga4" src={`${GA_SCRIPT_URL}?id=${encodeURIComponent(measurementId)}`} strategy="afterInteractive" /> : null;
}
