"use client";

import Link from "next/link";
import { useId } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { writeAnalyticsConsent } from "@/lib/analytics-consent";
import { COOKIES_POLICY_HREF, formatLegalDate } from "@/lib/legal-links";
import { useAnalyticsConsent } from "./useAnalyticsConsent";

/** Ustawienia → Pliki cookies: stan faktyczny (tylko niezbędne) i — gdy analityka jest włączona — zgoda na statystyki. */
export function CookiesSection({ analyticsEnabled }: { analyticsEnabled: boolean }) {
  const consent = useAnalyticsConsent();
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className="flex flex-col gap-4">
      <div id={titleId}>
        <SectionTitle>{t("legal.settings.cookies.title")}</SectionTitle>
      </div>
      <p className="max-w-prose text-md text-ink">{analyticsEnabled ? t("legal.settings.cookies.leadAnalytics") : t("legal.settings.cookies.lead")}</p>
      <p className="max-w-prose text-md text-muted">{t("legal.settings.cookies.stored")}</p>
      {analyticsEnabled ? (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <h3 className="text-md font-semibold text-ink">{t("legal.settings.cookies.analytics")}</h3>
          <p className="max-w-prose text-md text-muted">{t("legal.settings.cookies.analyticsLead")}</p>
          <p className="text-md text-ink" aria-live="polite">
            {consent?.granted
              ? t("legal.settings.cookies.analyticsOn", { date: formatLegalDate(consent.at) })
              : t("legal.settings.cookies.analyticsOff")}
          </p>
          <Button variant="secondary" className="self-start" onClick={() => writeAnalyticsConsent(!consent?.granted)}>
            {consent?.granted ? t("legal.settings.cookies.deny") : t("legal.settings.cookies.allow")}
          </Button>
        </div>
      ) : null}
      <Link href={COOKIES_POLICY_HREF} className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center self-start text-md text-accent underline underline-offset-2">
        {t("legal.settings.cookies.policy")}
      </Link>
    </Card>
  );
}
