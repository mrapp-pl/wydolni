import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { isStaleRace, raceDistanceLabel, upcomingRaces } from "@wydolni/core/race-catalog";
import { localDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/button-styles";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { PageHeader } from "@/components/ui/PageHeader";
import { RACE_SUGGEST_URL } from "@/lib/feedback-links";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { formatDayLong } from "@/lib/format-day";
import { FreeNote } from "@/components/site/FreeNote";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";

const PATH = "/starty";
const TITLE = t("starty.title");
const DESCRIPTION = t("starty.lead");

/** Przyszłe starty liczone raz na kilka godzin (dzień „dziś” w Europe/Warsaw), nie przy każdym żądaniu. */
async function loadRaces() {
  "use cache";
  cacheLife("hours");
  const today = localDay();
  return { today, races: upcomingRaces(readRaceCatalog(), today) };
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
  const { today, races } = await loadRaces();
  const graph = [
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("starty.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={t("starty.name")} lead={t("starty.lead")} />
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
      ) : (
        <ol className="flex max-w-prose flex-col gap-3">
          {races.map((r) => (
            <li key={r.id}>
              <Card as="div" className={CARD_LINKED}>
                <h2 className="text-lg font-semibold text-ink">
                  <Link href={`/starty/${r.id}`} className={CARD_LINK}>
                    {r.name}
                  </Link>
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  <time dateTime={r.date}>{formatDayLong(r.date)}</time> · {r.city}
                </p>
                <p className="mt-2 text-md text-ink">
                  {t("starty.distances")}: {r.distancesKm.map(raceDistanceLabel).join(", ")}
                </p>
                <p className="mt-2 text-sm text-muted">
                  {t("starty.checked", { date: formatDayLong(r.checkedAt) })}
                  {isStaleRace(r, today) ? <> · {t("starty.stale")}</> : null}
                </p>
                <p className="mt-2 text-sm">
                  <ExternalLink href={r.sourceUrl} className="relative z-10 inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11">
                    {t("starty.source")}
                  </ExternalLink>
                </p>
              </Card>
            </li>
          ))}
        </ol>
      )}
      <p className="max-w-prose text-sm text-muted">
        {t("starty.addHint")}{" "}
        <ExternalLink href={RACE_SUGGEST_URL} className="text-accent underline underline-offset-2">
          {t("starty.add")}
        </ExternalLink>{" "}
        {t("starty.addAccount")}
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
