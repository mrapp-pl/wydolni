import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { PaceGroupsTool } from "@/components/calc/PaceGroupsTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/grupy-tempa";

export function generateMetadata(): Metadata {
  const title = t("calc.paceGroups.title");
  const description = t("calc.paceGroups.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function PaceGroupsPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.paceGroups.title"),
      description: t("calc.paceGroups.description"),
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
      { name: t("calc.paceGroups.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.paceGroups.title")} lead={t("calc.paceGroups.lead")} />
      <Card>
        <PaceGroupsTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.paceGroups.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.paceGroups.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/trening-grupowy" className="underline">{t("calc.groupSession.title")}</Link>
          {" · "}
          <Link href="/narzedzia/konspekt-zajec" className="underline">{t("calc.outline.breadcrumb")}</Link>
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
