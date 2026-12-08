import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { OfflineHints } from "@/components/pwa/OfflineHints";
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
          <OfflineHints
            hints={[
              { href: "/app/zywienie", label: t("pwa.offlineHints.nutrition") },
              { href: "/app/kalkulatory", label: t("pwa.offlineHints.calculators") },
              { href: "/app/dziennik", label: t("pwa.offlineHints.journal") },
              { href: "/app/plan", label: t("pwa.offlineHints.plan") },
            ]}
          />
        </section>
      </StatePage>
    </main>
  );
}
