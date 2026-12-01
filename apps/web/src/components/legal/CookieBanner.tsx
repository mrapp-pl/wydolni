"use client";

import Link from "next/link";
import { useId } from "react";
import { buttonClasses } from "@/components/ui/button-styles";
import { writeAnalyticsConsent } from "@/lib/analytics-consent";
import { COOKIES_POLICY_HREF } from "@/lib/legal-links";
import { useAnalyticsConsent } from "./useAnalyticsConsent";

/**
 * Baner zgody na statystyki — tylko gdy właściciel włączy analitykę (`ANALYTICS_ENABLED=true`). Dziś Serwis nie ma
 * trackerów, więc baner się nie pokazuje. „Odrzuć wszystkie” na pierwszym poziomie, równorzędne z „Zgadzam się”.
 */
export type CookieBannerTexts = { title: string; body: string; policy: string; reject: string; accept: string };

// Teksty przychodzą z serwera (layout): baner jest w układzie głównym, więc nie wolno mu ciągnąć całego słownika do przeglądarki.
export function CookieBanner({ enabled, texts }: { enabled: boolean; texts: CookieBannerTexts }) {
  const consent = useAnalyticsConsent();
  const titleId = useId();
  if (!enabled || consent !== null) return null;
  return (
    <section aria-labelledby={titleId} className="fixed inset-x-0 bottom-0 z-40 max-h-[85dvh] overflow-y-auto overscroll-contain border-t border-line bg-surface px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="mx-auto flex max-w-content flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex max-w-prose flex-col gap-1">
          <h2 id={titleId} className="text-md font-semibold text-ink">
            {texts.title}
          </h2>
          <p className="text-sm text-muted">
            {texts.body}{" "}
            <Link href={COOKIES_POLICY_HREF} className="text-accent underline underline-offset-2">
              {texts.policy}
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" className={buttonClasses("secondary", "md")} onClick={() => writeAnalyticsConsent(false)}>
            {texts.reject}
          </button>
          <button type="button" className={buttonClasses("secondary", "md")} onClick={() => writeAnalyticsConsent(true)}>
            {texts.accept}
          </button>
        </div>
      </div>
    </section>
  );
}
