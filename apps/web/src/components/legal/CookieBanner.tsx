"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, type KeyboardEvent } from "react";
import { buttonClasses } from "@/components/ui/button-styles";
import { ABOVE_BOTTOM_NAV } from "@/components/ui/layout";
import { closeCookieSettings, writeAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics-consent";
import { isGaTrackedPath } from "@/lib/google-analytics";
import { COOKIES_POLICY_HREF } from "@/lib/legal-links";
import { useAnalyticsConsent, useCookieSettingsOpen } from "./useAnalyticsConsent";

/**
 * Baner zgody na statystyki (Google Analytics) — tylko gdy GA jest skonfigurowane na produkcji i tylko na stronach
 * publicznych. Dwa równorzędne przyciski („Akceptuję statystyki” / „Tylko niezbędne”), bez zaznaczeń domyślnych.
 * „Ustawienia cookies” w stopce otwierają go ponownie: zmiana decyzji albo wycofanie zgody.
 */
export type CookieBannerTexts = {
  title: string;
  body: string;
  policy: string;
  reject: string;
  accept: string;
  close: string;
  statusOn: string;
  statusOff: string;
};

// Teksty przychodzą z serwera (layout): baner jest w układzie głównym, więc nie wolno mu ciągnąć całego słownika do przeglądarki.
export function CookieBanner({ enabled, texts }: { enabled: boolean; texts: CookieBannerTexts }) {
  const consent = useAnalyticsConsent();
  const reopened = useCookieSettingsOpen();
  // Na serwerze i przy hydracji (consent === undefined) nic: ścieżkę czytamy dopiero w przeglądarce, więc baner
  // w układzie głównym nie czyni stron dynamicznymi (ten sam wzorzec co WebAnalytics).
  if (!enabled || consent === undefined) return null;
  if (consent !== null && !reopened) return null;
  return (
    <Suspense fallback={null}>
      <BannerOnPublicPage consent={consent} reopened={reopened} texts={texts} />
    </Suspense>
  );
}

function BannerOnPublicPage(props: { consent: AnalyticsConsent | null; reopened: boolean; texts: CookieBannerTexts }) {
  const pathname = usePathname();
  if (!pathname || !isGaTrackedPath(pathname)) return null;
  return <BannerSheet {...props} />;
}

function BannerSheet({ consent, reopened, texts }: { consent: AnalyticsConsent | null; reopened: boolean; texts: CookieBannerTexts }) {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  // Otwarte z „Ustawień cookies”: fokus na nagłówek banera, a po decyzji z powrotem na przycisk w stopce.
  // Przy pierwszym pokazaniu nie zabieramy fokusu — baner nie blokuje strony.
  useEffect(() => {
    if (!reopened) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    headingRef.current?.focus();
  }, [reopened]);

  const restoreFocus = () => {
    const target = returnFocus.current ?? document.getElementById("tresc");
    target?.focus({ preventScroll: true });
  };
  const choose = (granted: boolean) => {
    restoreFocus();
    writeAnalyticsConsent(granted);
  };
  const close = () => {
    restoreFocus();
    closeCookieSettings();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (reopened && e.key === "Escape") {
      e.stopPropagation();
      close();
    }
  };

  const choiceButton = buttonClasses("secondary", "md", "min-h-11 w-full sm:w-auto");
  return (
    <section
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      className={`sticky inset-x-0 ${ABOVE_BOTTOM_NAV} wide:bottom-0 z-30 max-h-[70dvh] overflow-y-auto overscroll-contain border-t border-line bg-surface px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(0_0_0/0.08)] sm:px-6 print:hidden`}
    >
      <div className="mx-auto flex max-w-content flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex max-w-prose flex-col gap-1">
          <h2 id={titleId} ref={headingRef} tabIndex={-1} className="text-md font-semibold text-ink focus:outline-none">
            {texts.title}
          </h2>
          <p className="text-sm text-muted">{texts.body}</p>
          {reopened && consent ? (
            <p className="text-sm text-ink" aria-live="polite">
              {consent.granted ? texts.statusOn : texts.statusOff}
            </p>
          ) : null}
          <Link href={COOKIES_POLICY_HREF} className="inline-flex min-h-11 items-center self-start text-sm text-accent underline underline-offset-2">
            {texts.policy}
          </Link>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button type="button" className={choiceButton} onClick={() => choose(false)}>
            {texts.reject}
          </button>
          <button type="button" className={choiceButton} onClick={() => choose(true)}>
            {texts.accept}
          </button>
          {reopened ? (
            <button type="button" className={buttonClasses("ghost", "md", "col-span-2 min-h-11 sm:col-span-1")} onClick={close}>
              {texts.close}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
