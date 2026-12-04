import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { CalcSearch } from "@/components/calc/CalcSearch";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { GoalTile, type GoalTone } from "@/components/ui/GoalTile";
import { HubHeader } from "@/components/ui/HubHeader";
import { Icon, type IconName } from "@/components/ui/Icon";
import { FEATURED_TOOLS, TOOLS, TOOL_MOMENTS, toolSummary, type ToolMoment } from "@/lib/tools";

const GROUP_TITLE: Record<ToolMoment, string> = {
  before: "calc.index.toolsGroupBefore",
  during: "calc.index.toolsGroupDuring",
  after: "calc.index.toolsGroupAfter",
  group: "calc.index.toolsGroupGroup",
};

const HINT: Record<ToolMoment, string> = {
  before: "calc.index.toolsHintBefore",
  during: "calc.index.toolsHintDuring",
  after: "calc.index.toolsHintAfter",
  group: "calc.index.toolsHintGroup",
};
const ICON: Record<ToolMoment, IconName> = { before: "races", during: "run", after: "trends", group: "coach" };
const TONE: Record<ToolMoment, GoalTone> = { before: "accent", during: "move", after: "rest", group: "body" };
const FEATURED_ICON: IconName[] = ["clock", "races", "run", "goals"];
const ID_PREFIX = "moment-";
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
      <section aria-labelledby="tools-moments" className="flex flex-col gap-3">
        <h2 id="tools-moments" className="text-lg font-semibold text-ink">
          {t("calc.index.toolsMomentsTitle")}
        </h2>
        <CardGrid aria-label={t("calc.index.toolsMomentsNav")}>
          {TOOL_MOMENTS.map((m) => (
            <CardGridItem key={m}>
              <GoalTile
                href={`#${ID_PREFIX}${m}`}
                name={groups[m]!}
                hint={t(HINT[m] as never)}
                count={t("calc.index.toolsCount").replace("{n}", String(TOOLS.filter((x) => x.moment === m).length))}
                icon={<Icon name={ICON[m]} size={22} />}
                tone={TONE[m]}
              />
            </CardGridItem>
          ))}
        </CardGrid>
      </section>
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
      <h2 className="-mb-5 text-lg font-semibold text-ink">{t("calc.index.toolsAllTitle")}</h2>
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
