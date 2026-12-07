import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { NextStepCard } from "@/components/article/NextStepCard";
import { CalcSearch } from "@/components/calc/CalcSearch";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { HubHeader } from "@/components/ui/HubHeader";
import { Icon, type IconName } from "@/components/ui/Icon";
import { FEATURED_TOOLS, TOOLS, TOOL_MOMENTS, toolSummary, type ToolMoment } from "@/lib/tools";
import { SectionTitle } from "@/components/ui/SectionTitle";

const GROUP_TITLE: Record<ToolMoment, string> = {
  before: "calc.index.toolsGroupBefore",
  during: "calc.index.toolsGroupDuring",
  after: "calc.index.toolsGroupAfter",
  group: "calc.index.toolsGroupGroup",
};

const FEATURED_ICON: IconName[] = ["clock", "races", "run", "goals"];
const ID_PREFIX = "moment-";
const PATH = "/narzedzia";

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
  const items = TOOLS.map((tool) => ({
    id: tool.slug,
    slug: tool.slug,
    group: tool.moment,
    name: t(`calc.${tool.key}.title`),
    description: toolSummary(t(`calc.${tool.key}.lead`)),
  }));
  const groups = Object.fromEntries(TOOL_MOMENTS.map((m) => [m, t(GROUP_TITLE[m] as never)]));
  const featured = FEATURED_TOOLS.flatMap((slug) => items.filter((i) => i.slug === slug));
  const before = (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="tools-featured" className="flex flex-col gap-3">
        <h2 id="tools-featured" className="text-lg font-semibold text-ink">
          {t("calc.index.toolsFeaturedTitle")}
        </h2>
        <CardGrid>
          {featured.map((f, i) => (
            <CardGridItem key={f.id}>
              <ContentCard href={`${PATH}/${f.slug}`} title={f.name} description={f.description} icon={<Icon name={FEATURED_ICON[i] ?? "calculators"} size={20} />} />
            </CardGridItem>
          ))}
        </CardGrid>
      </section>
      <SectionTitle size="lg">{t("calc.index.toolsAllTitle")}</SectionTitle>
    </div>
  );
  return (
    <>
      <HubHeader title={t("calc.index.toolsTitle")} lead={t("calc.index.toolsLead")} />
      <CalcSearch
        basePath={PATH}
        beforeList={before}
        collapsible
        openFirst={false}
        preview={6}
        showAllLabel={t("calc.index.toolsShowAll")}
        idPrefix={ID_PREFIX}
        items={items}
        labels={{
          label: t("calc.index.toolsSearchLabel"),
          placeholder: t("calc.index.toolsSearchPlaceholder"),
          empty: t("calc.index.toolsSearchEmpty"),
          report: t("calc.index.toolsSearchReport"),
          reportTitle: t("calc.index.toolsSearchReportTitle"),
          reportProblem: t("calc.index.toolsSearchReportProblem"),
          count: t("calc.index.searchCount"),
          groups,
        }}
      />
      <NextStepCard href="/kalkulatory" label={t("calc.index.toolsMoreCalc")} />
      <p className="max-w-prose text-sm text-muted">
        <Link href="/dla-klubow" className="text-accent underline underline-offset-2">
          {t("calc.index.toolsMoreClubs")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
