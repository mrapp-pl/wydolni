import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { TOOLS, toolsByMoment, type ToolMoment } from "@/lib/tools";

const GROUP_TITLE: Record<ToolMoment, string> = {
  before: "calc.index.toolsGroupBefore",
  during: "calc.index.toolsGroupDuring",
  after: "calc.index.toolsGroupAfter",
  group: "calc.index.toolsGroupGroup",
};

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
      {toolsByMoment().map(({ moment, tools }) => (
        <section key={moment} aria-labelledby={`tools-${moment}`} className="max-w-prose">
          <h2 id={`tools-${moment}`} className="mb-3 text-xl font-semibold text-ink">
            {t(GROUP_TITLE[moment] as never)}
          </h2>
          <ul className="flex flex-col gap-3">
            {tools.map((tool) => (
              <li key={tool.slug}>
                <Card as="div">
                  <h3 className="text-lg font-semibold text-ink">
                    <Link href={`${PATH}/${tool.slug}`} className={LINK}>
                      {t(`calc.${tool.key}.title`)}
                    </Link>
                  </h3>
                  <p className="mt-1 text-md text-ink">{t(`calc.${tool.key}.lead`)}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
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
