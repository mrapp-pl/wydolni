import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { freshRecurringRuns, groupRecurringByWeekday } from "@wydolni/core/recurring-runs";
import { localDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { PageHeader } from "@/components/ui/PageHeader";
import { INLINE_LINK } from "@/components/ui/card-link";
import { buttonClasses } from "@/components/ui/button-styles";
import { FreeNote } from "@/components/site/FreeNote";
import { RECURRING_SUGGEST_URL } from "@/lib/feedback-links";
import { formatDayLong } from "@/lib/format-day";
import { recurringAnchor, recurringItemListElements } from "@/lib/recurring-item-list";
import { readRecurringRuns } from "@/lib/recurring-runs-files";

const PATH = "/biegi-cykliczne";

/** Świeże wpisy liczone raz na kilka godzin (dzień „dziś” w Europe/Warsaw). */
async function load() {
  "use cache";
  cacheLife("hours");
  return freshRecurringRuns(readRecurringRuns(), localDay());
}

export async function generateMetadata(): Promise<Metadata> {
  const base = pageMetadata({ title: t("starty.recurring.title"), description: t("starty.recurring.lead"), path: PATH });
  // Pusty katalog = strona bez treści: poza wyszukiwarką, dopóki nie ma pierwszego wpisu.
  return (await load()).length === 0 ? { ...base, robots: { index: false, follow: true } } : base;
}

export default async function RecurringRunsPage() {
  const runs = await load();
  const groups = groupRecurringByWeekday(runs);
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("starty.name"), path: "/starty" },
    { name: t("starty.recurring.breadcrumb"), path: PATH },
  ];
  const graph = [
    breadcrumbJsonLd(crumbs),
    {
      "@type": "ItemList",
      name: t("starty.recurring.name"),
      itemListElement: recurringItemListElements(runs, absoluteUrl(PATH)),
    },
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("starty.recurring.name")} lead={t("starty.recurring.lead")} />
      <FreeNote />
      {runs.length === 0 ? (
        <EmptyState
          icon="races"
          text={t("starty.recurring.empty")}
          action={
            <ExternalLink href={RECURRING_SUGGEST_URL} className={buttonClasses("primary", "md")}>
              {t("starty.recurring.add")}
            </ExternalLink>
          }
        />
      ) : (
        <div className="flex max-w-prose flex-col gap-6">
          {groups.map((g) => (
            <section key={g.weekday} aria-labelledby={`dzien-${g.weekday}`} className="flex flex-col gap-3">
              <h2 id={`dzien-${g.weekday}`} className="text-lg font-semibold text-ink">
                {g.label}
              </h2>
              <ul className="flex flex-col gap-3">
                {g.runs.map((r) => (
                  <li key={r.id} id={recurringAnchor(r.id)}>
                    <Card as="div">
                      <h3 className="text-md font-semibold text-ink">
                        {r.name} <span className="font-normal text-muted">· {r.city}</span>
                      </h3>
                      <p className="mt-1 text-md text-ink">{t("starty.recurring.start", { time: r.time, place: r.startPlace })}</p>
                      <p className="mt-1 text-sm text-muted">
                        {r.free ? t("starty.recurring.free") : t("starty.recurring.notFree")} · {t("starty.checked", { date: formatDayLong(r.checkedAt) })}
                      </p>
                      <ExternalLink href={r.sourceUrl} className="mt-2 inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11">
                        {t("starty.source")}
                      </ExternalLink>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="text-sm text-muted">{t("starty.recurring.footnote")}</p>
          <ExternalLink href={RECURRING_SUGGEST_URL} className={buttonClasses("secondary", "md")}>
            {t("starty.recurring.add")}
          </ExternalLink>
        </div>
      )}
      <p className="max-w-prose text-md">
        <Link href="/pomoz/dodaj-bieg-cykliczny" className={INLINE_LINK}>
          {t("help.recurringBuilder.link")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
