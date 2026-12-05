import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { groupRacesByMonth, isStaleRace, raceDistanceLabel, upcomingRaces } from "@wydolni/core/race-catalog";
import { raceFeeds } from "@wydolni/core/race-feeds";
import { localDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/button-styles";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { HubHeader } from "@/components/ui/HubHeader";
import { PAGE_STACK } from "@/components/ui/layout";
import { RACE_SUGGEST_URL } from "@/lib/feedback-links";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { PrintButton } from "@/components/ui/PrintButton";
import { PrintFooter } from "@/components/site/PrintFooter";
import { formatDayLong, formatMonthYear } from "@/lib/format-day";
import { RaceFilter } from "@/components/race/RaceFilter";
import { MyRaces } from "@/components/race/MyRaces";
import { RaceStarButton } from "@/components/race/RaceStarButton";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { FreeNote } from "@/components/site/FreeNote";
import { CARD_LINK, CARD_LINKED, INLINE_LINK } from "@/components/ui/card-link";

const PATH = "/starty";
const TITLE = t("starty.title");
const DESCRIPTION = t("starty.lead");

/** Przyszłe starty liczone raz na kilka godzin (dzień „dziś” w Europe/Warsaw), nie przy każdym żądaniu. */
async function loadRaces() {
  "use cache";
  cacheLife("hours");
  const today = localDay();
  const all = readRaceCatalog();
  return { today, races: upcomingRaces(all, today), feeds: raceFeeds(all, today) };
}

export async function generateMetadata(): Promise<Metadata> {
  const empty = (await loadRaces()).races.length === 0;
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: absoluteUrl(PATH) },
    // Pusty katalog = strona bez treści: poza wyszukiwarką, dopóki nie ma pierwszego startu.
    robots: empty ? { index: false, follow: true } : undefined,
    openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default async function RacesCatalogPage() {
  const { today, races, feeds } = await loadRaces();
  const months = groupRacesByMonth(races);
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("starty.name"), path: PATH },
  ];
  const graph = [breadcrumbJsonLd(crumbs)];

  return (
    <div className={PAGE_STACK}>
      <Breadcrumbs crumbs={crumbs} label={t("starty.crumbsLabel")} />
      <HubHeader decor title={t("starty.name")} lead={t("starty.lead")} />
      <FreeNote />
      {races.length === 0 ? (
        <EmptyState
          icon="races"
          text={t("starty.empty")}
          action={
            <>
              <ExternalLink href={RACE_SUGGEST_URL} className={buttonClasses("primary", "md")}>
                {t("starty.add")}
              </ExternalLink>
              <p className="max-w-prose text-xs text-muted">{t("starty.addAccount")}</p>
            </>
          }
        />
      ) : null}
      {races.length === 0 ? (
        <Card className="flex flex-col gap-1">
          <h2 className="text-md font-semibold text-ink">{t("starty.nextTitle")}</h2>
          <Link href="/plany" className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline underline-offset-2">
            {t("starty.nextPlans")}
          </Link>
          <Link href="/kalkulatory" className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline underline-offset-2">
            {t("starty.nextCalc")}
          </Link>
        </Card>
      ) : (
        <>
          <div className="flex flex-col items-start gap-2 print:hidden">
            <div className="flex flex-wrap gap-2">
              <PrintButton label={t("starty.print")} />
              <a href="/starty/kalendarz.ics" download className={buttonClasses("secondary", "md")}>
                {t("starty.allIcs")}
              </a>
            </div>
            <p className="max-w-prose text-sm text-muted">{t("starty.allIcsHint")}</p>
            {feeds.length > 0 ? (
              <details className="max-w-prose">
                <summary className="cursor-pointer py-3 text-md font-semibold text-ink">{t("starty.feedsTitle")}</summary>
                <p className="mb-3 text-sm text-muted">{t("starty.feedsHint")}</p>
                {(["distance", "city"] as const).map((kind) => {
                  const items = feeds.filter((f) => f.kind === kind);
                  if (items.length === 0) return null;
                  return (
                    <section key={kind} className="mb-3">
                      <h2 className="text-sm font-semibold text-muted">{t(kind === "distance" ? "starty.feedsDistances" : "starty.feedsCities")}</h2>
                      <ul className="flex flex-wrap gap-2 pt-2">
                        {items.map((f) => (
                          <li key={f.slug}>
                            <a href={`/starty/kalendarz/${f.slug}.ics`} download className={buttonClasses("secondary", "md")}>
                              {t("starty.feedLink", { label: f.label, count: String(f.count) })}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </details>
            ) : null}
          </div>
          <MyRaces
            races={races}
            today={today}
            dates={Object.fromEntries(races.map((r) => [r.id, formatDayLong(r.date)]))}
            baseUrl={absoluteUrl("")}
            messages={pickMessages(["starty.shortlist"])}
          />
          <RaceFilter races={races.map((r) => ({ id: r.id, name: r.name, city: r.city, distancesKm: r.distancesKm }))} messages={pickMessages(["starty.filter"])} />
          <div className="flex max-w-prose flex-col gap-6 print:hidden">
            {months.map((g) => (
              <section key={g.month} data-race-month={g.month} aria-labelledby={`m-${g.month}`} className="flex flex-col gap-3">
                <h2 id={`m-${g.month}`} className="text-md font-semibold capitalize text-muted">
                  {formatMonthYear(g.month)}
                </h2>
                <ol className="flex flex-col gap-3">
                  {g.races.map((r) => (
                    <li key={r.id} data-race-id={r.id}>
                      <Card as="div" className={CARD_LINKED}>
                        <h3 className="text-lg font-semibold text-ink [overflow-wrap:anywhere]">
                          <Link href={`/starty/${r.id}`} className={CARD_LINK}>
                            {r.name}
                          </Link>
                        </h3>
                        <p className="mt-0.5 text-sm text-muted [overflow-wrap:anywhere]">
                          <time dateTime={r.date}>{formatDayLong(r.date)}</time> · {r.city} · {r.distancesKm.map(raceDistanceLabel).join(", ")}
                        </p>
                        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                          <span>
                            {t("starty.checked", { date: formatDayLong(r.checkedAt) })}
                            {isStaleRace(r, today) ? <> · {t("starty.stale")}</> : null}
                          </span>
                          <ExternalLink href={r.sourceUrl} className={`relative z-10 ${INLINE_LINK}`}>
                            {t("starty.source")}
                          </ExternalLink>
                        </p>
                        <RaceStarButton id={r.id} name={r.name} messages={pickMessages(["starty.shortlist"])} className="relative z-10" />
                      </Card>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
          <section className="print-sheet" aria-hidden="true">
            <h2 className="mb-2 text-xl font-bold">{t("starty.printTitle")}</h2>
            {months.map((g) => (
              <div key={g.month} className="mb-2">
                <h3 className="font-semibold capitalize">{formatMonthYear(g.month)}</h3>
                <ul className="text-[11pt]">
                  {g.races.map((r) => (
                    <li key={r.id}>
                      <time dateTime={r.date}>{formatDayLong(r.date)}</time> — {r.name}, {r.city} ({r.distancesKm.map(raceDistanceLabel).join(", ")})
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <PrintFooter path={PATH} />
          </section>
        </>
      )}
      {races.length > 0 ? (
        <p className="max-w-prose text-sm text-muted">
          {t("starty.addHint")}{" "}
          <ExternalLink href={RACE_SUGGEST_URL} className="text-accent underline underline-offset-2">
            {t("starty.add")}
          </ExternalLink>{" "}
          {t("starty.addAccount")}
        </p>
      ) : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
