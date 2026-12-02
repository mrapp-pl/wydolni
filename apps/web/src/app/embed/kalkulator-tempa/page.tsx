import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { EmbedFrame } from "@/components/calc/EmbedFrame";
import { EmbedPace } from "@/components/calc/EmbedPace";
import { SITE_URL } from "@/components/calc/seo";
import { parseEmbedParams } from "@/lib/embed-params";

export const metadata: Metadata = {
  title: t("embed.paceTitle"),
  robots: { index: false, follow: false },
};

async function Widget({ searchParams }: Pick<PageProps<"/embed/kalkulator-tempa">, "searchParams">) {
  const { distance, theme } = parseEmbedParams(await searchParams);
  return (
    <EmbedFrame theme={theme}>
      <EmbedPace initialDistance={distance} />
    </EmbedFrame>
  );
}

export default function EmbedPacePage({ searchParams }: PageProps<"/embed/kalkulator-tempa">) {
  return (
    <>
      <h1 className="text-lg font-semibold text-ink">{t("embed.paceTitle")}</h1>
      <Suspense fallback={<EmbedPace />}>
        <Widget searchParams={searchParams} />
      </Suspense>
      <footer className="border-t border-line pt-2 text-sm text-muted">
        <a href={SITE_URL} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-medium text-accent underline">
          {t("embed.footer")}
          <span className="sr-only"> {t("common.newTab")}</span>
        </a>
      </footer>
    </>
  );
}
