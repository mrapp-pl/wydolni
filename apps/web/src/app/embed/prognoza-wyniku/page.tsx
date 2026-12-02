import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { EmbedPredict } from "@/components/calc/EmbedPredict";
import { SITE_URL } from "@/components/calc/seo";

export const metadata: Metadata = {
  title: t("embed.predictTitle"),
  robots: { index: false, follow: false },
};

export default function EmbedPredictPage() {
  return (
    <>
      <h1 className="text-lg font-semibold text-ink">{t("embed.predictTitle")}</h1>
      <EmbedPredict />
      <footer className="border-t border-line pt-2 text-sm text-muted">
        <a href={SITE_URL} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-medium text-accent underline">
          {t("embed.footer")}
          <span className="sr-only"> {t("common.newTab")}</span>
        </a>
      </footer>
    </>
  );
}
