import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { RaceFileBuilder } from "@/components/site/RaceFileBuilder";
import { INLINE_LINK } from "@/components/ui/card-link";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/pomoz/dodaj-start";
const TITLE = t("help.builder.title");
const DESCRIPTION = t("help.builder.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function RaceFileBuilderPage() {
  const graph = [
    { "@type": "WebPage", name: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), inLanguage: "pl-PL", dateModified: CONTENT_MODIFIED },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("help.name"), path: "/pomoz" },
      { name: t("help.builder.name"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("help.builder.name")} lead={t("help.builder.lead")} />
      <section aria-labelledby="rules-title" className="flex max-w-prose flex-col gap-2">
        <h2 id="rules-title" className="text-lg font-semibold text-ink">
          {t("help.builder.rulesTitle")}
        </h2>
        <ul className="list-disc pl-5 text-md text-ink">
          <li>{t("help.builder.rules.r1")}</li>
          <li>{t("help.builder.rules.r2")}</li>
          <li>{t("help.builder.rules.r3")}</li>
          <li>{t("help.builder.rules.r4")}</li>
        </ul>
      </section>
      <RaceFileBuilder messages={pickMessages(["help.builder", "common.required", "common.newTab", "common.fixFields"])} />
      <p className="max-w-prose text-md">
        <Link href="/pomoz" className={INLINE_LINK}>
          {t("help.builder.back")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
