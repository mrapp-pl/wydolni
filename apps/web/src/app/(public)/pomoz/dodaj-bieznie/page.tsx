import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { TrackFileBuilder } from "@/components/site/TrackFileBuilder";
import { INLINE_LINK } from "@/components/ui/card-link";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/pomoz/dodaj-bieznie";
const TITLE = t("help.trackBuilder.title");
const DESCRIPTION = t("help.trackBuilder.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function TrackFileBuilderPage() {
  const graph = [
    { "@type": "WebPage", name: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), inLanguage: "pl-PL", dateModified: CONTENT_MODIFIED },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("help.name"), path: "/pomoz" },
      { name: t("help.trackBuilder.name"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("help.trackBuilder.name")} lead={t("help.trackBuilder.lead")} />
      <section aria-labelledby="rules-title" className="flex max-w-prose flex-col gap-2">
        <h2 id="rules-title" className="text-lg font-semibold text-ink">
          {t("help.trackBuilder.rulesTitle")}
        </h2>
        <ul className="list-disc pl-5 text-md text-ink">
          <li>{t("help.trackBuilder.rules.r1")}</li>
          <li>{t("help.trackBuilder.rules.r2")}</li>
          <li>{t("help.trackBuilder.rules.r3")}</li>
          <li>{t("help.trackBuilder.rules.r4")}</li>
        </ul>
      </section>
      <TrackFileBuilder messages={pickMessages(["help.trackBuilder", "common.required", "common.newTab", "common.fixFields"])} />
      <p className="max-w-prose text-md">
        <Link href="/pomoz" className={INLINE_LINK}>
          {t("help.trackBuilder.back")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
