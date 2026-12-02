import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { TOOLS } from "@/lib/tools";

const PATH = "/narzedzia";
const LINK = "inline-flex min-h-10 items-center font-semibold text-accent underline underline-offset-2 pointer-coarse:min-h-11";

export function generateMetadata(): Metadata {
  const title = t("calc.index.toolsTitle");
  const description = t("calc.index.toolsDescription");
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(PATH) },
    openGraph: { title, description, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function ToolsIndexPage() {
  const graph = [
    {
      "@type": "CollectionPage",
      name: t("calc.index.toolsTitle"),
      description: t("calc.index.toolsDescription"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: TOOLS.map((tool, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t(`calc.${tool.key}.title`),
          url: absoluteUrl(`${PATH}/${tool.slug}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.toolsTitle"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.index.toolsTitle")} lead={t("calc.index.toolsLead")} />
      <ul className="flex max-w-prose flex-col gap-3">
        {TOOLS.map((tool) => (
          <li key={tool.slug}>
            <Card as="div">
              <h2 className="text-lg font-semibold text-ink">
                <Link href={`${PATH}/${tool.slug}`} className={LINK}>
                  {t(`calc.${tool.key}.title`)}
                </Link>
              </h2>
              <p className="mt-1 text-md text-ink">{t(`calc.${tool.key}.lead`)}</p>
            </Card>
          </li>
        ))}
      </ul>
      <p className="max-w-prose text-md text-ink">
        <Link href="/kalkulatory" className={LINK}>
          {t("calc.index.toolsMoreCalc")}
        </Link>
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/dla-klubow" className={LINK}>
          {t("calc.index.toolsMoreClubs")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
