import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { GroupSessionTool } from "@/components/calc/GroupSessionTool";
import { GroupSessionFallback } from "@/components/calc/ToolFallbacks";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { TOOL_SPACE } from "@/components/calc/ToolSpace";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/trening-grupowy";

export function generateMetadata(): Metadata {
  const title = t("calc.groupSession.title");
  const description = t("calc.groupSession.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function GroupSessionPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.groupSession.title"),
      description: t("calc.groupSession.description"),
      url: absoluteUrl(PATH),
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      publisher: publisherJsonLd(),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.groupSession.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.groupSession.title")} lead={t("calc.groupSession.lead")} />
      <Card>
          <Suspense
          fallback={
            <div className={TOOL_SPACE.groupSession}>
              <GroupSessionFallback />
            </div>
          }
        >
          <GroupSessionTool />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.groupSession.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.groupSession.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/stoper-interwalow" className="underline">{t("calc.intervalTimer.timerLink")}</Link>
          {" · "}
          <Link href="/narzedzia/konspekt-zajec" className="underline">{t("calc.outline.breadcrumb")}</Link>
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
