import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { RecurringFileBuilder } from "@/components/site/RecurringFileBuilder";
import { INLINE_LINK } from "@/components/ui/card-link";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/pomoz/dodaj-bieg-cykliczny";
const TITLE = t("help.recurringBuilder.title");
const DESCRIPTION = t("help.recurringBuilder.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function RecurringFileBuilderPage() {
  const graph = [
    { "@type": "WebPage", name: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), inLanguage: "pl-PL", dateModified: CONTENT_MODIFIED },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("help.name"), path: "/pomoz" },
      { name: t("help.recurringBuilder.name"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("help.recurringBuilder.name")} lead={t("help.recurringBuilder.lead")} />
      <section aria-labelledby="rules-title" className="flex max-w-prose flex-col gap-2">
        <h2 id="rules-title" className="text-lg font-semibold text-ink">
          {t("help.recurringBuilder.rulesTitle")}
        </h2>
        <ul className="list-disc pl-5 text-md text-ink">
          <li>{t("help.recurringBuilder.rules.r1")}</li>
          <li>{t("help.recurringBuilder.rules.r2")}</li>
          <li>{t("help.recurringBuilder.rules.r3")}</li>
          <li>{t("help.recurringBuilder.rules.r4")}</li>
        </ul>
      </section>
      <RecurringFileBuilder messages={pickMessages(["help.recurringBuilder", "common.required", "common.newTab", "common.fixFields"])} />
      <p className="max-w-prose text-md">
        <Link href="/pomoz" className={INLINE_LINK}>
          {t("help.recurringBuilder.back")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
