import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { goalPlanHref } from "@wydolni/core/goal-prefill";
import { daysUntilRace, isRaceIndexable, isStaleRace, raceById, raceDistanceLabel, raceEventJsonLd, relatedRaces } from "@wydolni/core/race-catalog";
import { raceToolLinksFor } from "@wydolni/core/race-tool-links";
import { formatDurationWords } from "@wydolni/core/time";
import { startBagHref } from "@wydolni/core/start-card-url";
import { localDay } from "@wydolni/core/local-day";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { RaceIcsButton } from "@/components/race/RaceIcsButton";
import { RaceStarButton } from "@/components/race/RaceStarButton";
import { RaceShareButton } from "@/components/race/RaceShareButton";
import { ButtonLink } from "@/components/ui/Button";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { ContentCard } from "@/components/ui/ContentCard";
import { Disclosure } from "@/components/ui/Disclosure";
import { H2_CLASS, LIST_STACK } from "@/components/ui/layout";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { PageHeader } from "@/components/ui/PageHeader";
import { raceCorrectionUrl } from "@/lib/feedback-links";
import { INLINE_LINK } from "@/components/ui/card-link";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { formatDayLong } from "@/lib/format-day";

type Props = { params: Promise<{ slug: string }> };

// Adresy z katalogu `content/starty` czytanego przy budowie. Pusty katalog: jeden zastępczy adres, który daje 404
// (Next nie przyjmuje pustej listy); nieznany adres → HTTP 404 z `noindex`.
export const instant = false;
export const ensureStatic = "navigation";
const PLACEHOLDER = "brak-startow";

export function generateStaticParams() {
  const ids = readRaceCatalog().map((r) => r.id);
  return (ids.length > 0 ? ids : [PLACEHOLDER]).map((slug) => ({ slug }));
}

const TOOL_LINK = "inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2";

const pathOf = (slug: string) => `/starty/${slug}`;

/** Dzień „dziś” (Europe/Warsaw) liczony raz na kilka godzin, nie przy każdym żądaniu. */
async function loadRace(slug: string) {
  "use cache";
  cacheLife("hours");
  const today = localDay();
  const all = readRaceCatalog();
  const race = raceById(all, slug);
  return { today, race, similar: race ? relatedRaces(race, all, today) : [] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { today, race } = await loadRace(slug);
  if (!race) return { title: t("site.notFound.title"), robots: { index: false } };
  const meta = pageMetadata({
    title: race.name,
    description: t("starty.detail.metaDescription", {
      name: race.name,
      city: race.city,
      date: formatDayLong(race.date),
      distances: race.distancesKm.map(raceDistanceLabel).join(", "),
      checked: formatDayLong(race.checkedAt),
    }),
    path: pathOf(race.id),
    image: null, // from this segment's opengraph-image.tsx
  });
  return isRaceIndexable(race, today) ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default async function RacePage({ params }: Props) {
  const { slug } = await params;
  const { today, race, similar } = await loadRace(slug);
  if (!race) notFound();
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("starty.name"), path: "/starty" },
    { name: race.name, path: pathOf(race.id) },
  ];
  const eventLd = raceEventJsonLd(race, absoluteUrl(pathOf(race.id)), today);
  const graph = [
    breadcrumbJsonLd(crumbs),
    ...(eventLd ? [eventLd] : []),
  ];

  const daysLeft = daysUntilRace(race, today);
  const countdown = daysLeft > 0 ? tp("starty.detail.countdown", daysLeft) : daysLeft === 0 ? t("starty.detail.countdownToday") : t("starty.detail.countdownPast");
  const hasCourse = race.timeLimitMinutes !== undefined || !!race.surface || !!race.profile || !!race.courseNote;
  const planHref = goalPlanHref(race.date, race.distancesKm);
  const bagHref = startBagHref(race.distancesKm);
  const toolLinks = raceToolLinksFor(race.distancesKm);
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("calc.common.crumbsLabel")} />
      <PageHeader title={race.name} lead={race.city} />
      <Card as="div" className="max-w-prose">
        <dl className="flex flex-col gap-3 text-md text-ink [overflow-wrap:anywhere]">
          <div>
            <dt className="text-sm text-muted">{t("starty.detail.when")}</dt>
            <dd className="font-semibold">
              <time dateTime={race.date}>{formatDayLong(race.date)}</time>
              <span className="font-normal text-muted"> · {countdown}</span>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t("starty.detail.where")}</dt>
            <dd className="font-semibold">{race.city}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t("starty.distances")}</dt>
            <dd className="font-semibold">{race.distancesKm.map(raceDistanceLabel).join(", ")}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm">
          <ExternalLink href={race.sourceUrl} className={INLINE_LINK}>
            {t("starty.source")}
          </ExternalLink>
        </p>
      </Card>
      <div className="flex max-w-prose flex-col gap-3 sm:flex-row sm:items-start">
        {planHref ? <ButtonLink href={planHref}>{t("starty.detail.makePlan")}</ButtonLink> : null}
        <RaceStarButton id={race.id} name={race.name} messages={pickMessages(["starty.shortlist"])} />
        <RaceIcsButton race={race} messages={pickMessages(["starty.detail"])} />
        <RaceShareButton
          url={absoluteUrl(pathOf(race.id))}
          intro={t("starty.detail.shareIntro", {
            name: race.name,
            date: formatDayLong(race.date),
            city: race.city,
            distances: race.distancesKm.map(raceDistanceLabel).join(", "),
          })}
          messages={pickMessages(["starty.detail"])}
        />
      </div>
      {hasCourse ? (
        <Disclosure summary={t("starty.detail.course.title")}>
          <dl className="flex flex-col gap-2 text-md text-ink">
            {race.timeLimitMinutes !== undefined ? (
              <div>
                <dt className="text-sm text-muted">{t("starty.detail.course.timeLimit")}</dt>
                <dd className="font-semibold">{t("starty.detail.course.timeLimitValue", { time: formatDurationWords(race.timeLimitMinutes * 60) })}</dd>
              </div>
            ) : null}
            {race.surface ? (
              <div>
                <dt className="text-sm text-muted">{t("starty.detail.course.surface")}</dt>
                <dd className="font-semibold">{t(`starty.detail.course.surfaces.${race.surface}`)}</dd>
              </div>
            ) : null}
            {race.profile ? (
              <div>
                <dt className="text-sm text-muted">{t("starty.detail.course.profile")}</dt>
                <dd className="font-semibold">{t(`starty.detail.course.profiles.${race.profile}`)}</dd>
              </div>
            ) : null}
          </dl>
          {race.courseNote ? <p className="mt-2 text-sm text-muted [overflow-wrap:anywhere]">{race.courseNote}</p> : null}
          {race.timeLimitMinutes !== undefined ? (
            <p className="mt-2 text-sm">
              <Link href="/kalkulatory/limit-czasowy" className={INLINE_LINK}>
                {t("starty.detail.course.cutoffLink")}
              </Link>
            </p>
          ) : null}
        </Disclosure>
      ) : null}
      {toolLinks.length > 0 ? (
        <section aria-labelledby="race-tools" className="flex max-w-prose flex-col gap-3">
          <h2 id="race-tools" className={H2_CLASS}>
            {t("starty.detail.tools.title")}
          </h2>
          {toolLinks.map((l) => {
            const distance = raceDistanceLabel(l.distanceKm);
            return (
              <div key={l.distanceKm} className="flex flex-col gap-1">
                <p className="text-sm text-muted">{t("starty.detail.tools.intro", { distance })}</p>
                <ul className={`${LIST_STACK} list-none p-0`}>
                  {l.goalSlug ? (
                    <li>
                      <Link href={`/tempo/${l.goalSlug}`} className={TOOL_LINK}>
                        {t("starty.detail.tools.goalLink", { goal: tc(`calc.targets.items.${l.goalSlug}.name` as ContentKey) })}
                      </Link>
                    </li>
                  ) : null}
                  {l.paceTableSlug ? (
                    <li>
                      <Link href={`/tabela-tempa/${l.paceTableSlug}`} className={TOOL_LINK}>
                        {t("starty.detail.tools.tableLink", { distance })}
                      </Link>
                    </li>
                  ) : null}
                  <li>
                    <Link href={`/kalkulatory/${l.cutoffSlug}`} className={TOOL_LINK}>
                      {t("starty.detail.tools.cutoffLink")}
                    </Link>
                  </li>
                </ul>
              </div>
            );
          })}
        </section>
      ) : null}
      <Disclosure summary={t("starty.detail.verifyTitle")}>
        <p className="text-sm text-muted">
          {t("starty.checked", { date: formatDayLong(race.checkedAt) })}
          {isStaleRace(race, today) ? <> · {t("starty.stale")}</> : null}
        </p>
        <p className="mt-1 text-sm text-muted">{t("starty.detail.verify")}</p>
        <p className="mt-3 text-sm">
          <ExternalLink href={raceCorrectionUrl(race, t("starty.detail.reportTitle", { name: "{name}" }))} className={INLINE_LINK}>
            {t("starty.detail.reportChange")}
          </ExternalLink>
        </p>
        <p className="text-sm text-muted">{t("starty.detail.reportChangeHint")}</p>
      </Disclosure>
      {bagHref ? (
        <p className="text-sm">
          <Link href={bagHref} className="inline-flex min-h-10 items-center font-semibold text-accent underline underline-offset-2 pointer-coarse:min-h-11">
            {t("starty.detail.bagLink")}
          </Link>
        </p>
      ) : null}
      {similar.length > 0 ? (
        <section aria-labelledby="similar-races" className="flex flex-col gap-3">
          <h2 id="similar-races" className={H2_CLASS}>
            {t("starty.detail.similarTitle")}
          </h2>
          <ul className={`${LIST_STACK} list-none p-0`}>
            {similar.map((r) => (
              <li key={r.id}>
                <ContentCard href={pathOf(r.id)} title={r.name} meta={`${r.city} · ${formatDayLong(r.date)}`} variant="row" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-sm">
        <Link href="/starty" className={INLINE_LINK}>
          {t("starty.detail.back")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
