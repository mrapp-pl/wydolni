import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { StatePage } from "@/components/ui/StatePage";

// Strona zapasowa service workera: pokazuje się bez internetu, gdy danej strony nie ma jeszcze w pamięci.
export const metadata: Metadata = {
  title: t("pwa.offlineTitle"),
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main
      id="tresc"
      className="mx-auto flex w-full max-w-prose flex-1 flex-col justify-center px-4 py-8"
    >
      <StatePage
        title={t("pwa.offlineTitle")}
        lead={t("pwa.offlineText")}
        lanes={4}
        actions={<ButtonLink href="/app">{t("pwa.offlineBack")}</ButtonLink>}
      >
        <section
          aria-labelledby="offline-hints"
          className="flex flex-col gap-2 pt-4"
        >
          <h2 id="offline-hints" className="text-lg font-semibold text-ink">
            {t("pwa.offlineHintsTitle")}
          </h2>
          <p className="text-md text-muted">{t("pwa.offlineHintsLead")}</p>
          <ul className="flex flex-col">
            <li>
              <Link
                href="/app/zywienie"
                className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline"
              >
                {t("pwa.offlineHints.nutrition")}
              </Link>
            </li>
            <li>
              <Link
                href="/app/kalkulatory"
                className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline"
              >
                {t("pwa.offlineHints.calculators")}
              </Link>
            </li>
            <li>
              <Link
                href="/app/dziennik"
                className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline"
              >
                {t("pwa.offlineHints.journal")}
              </Link>
            </li>
            <li>
              <Link
                href="/app/plan"
                className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline"
              >
                {t("pwa.offlineHints.plan")}
              </Link>
            </li>
          </ul>
        </section>
      </StatePage>
    </main>
  );
}
