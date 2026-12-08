import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { absoluteUrl, blogRssAlternate, jsonLdHtml, pageMetadata, publisherJsonLd } from "@/components/calc/seo";
import { HOME_START_LINKS } from "@/lib/home-start";
import { HOME_HUBS, HOME_PICKS } from "@/lib/home-hubs";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { Icon } from "@/components/ui/Icon";
import { RouteLine } from "@/components/ui/RouteLine";
import { InstallCard } from "@/components/pwa/InstallCard";
import { installTexts } from "@/components/pwa/install-texts";
import { ResolutionBanner } from "@/components/site/ResolutionBanner";
import { HeroSentence } from "@/components/site/HeroSentence";
import { ReturningCard } from "@/components/site/ReturningCard";
import { H1_CLASS } from "@/components/ui/layout";
import { CARD_SURFACE } from "@/components/ui/Card";

export const metadata: Metadata = {
  ...pageMetadata({ title: t("site.meta.title"), description: t("site.meta.description"), path: "/" }),
  title: { absolute: t("site.meta.title") },
  alternates: { canonical: absoluteUrl("/"), types: blogRssAlternate() },
};

// WebSite bez SearchAction — /szukaj jest noindex, więc nie deklarujemy wyszukiwarki.
const graph = [
  {
    "@type": "WebSite",
    name: t("app.name"),
    url: absoluteUrl("/"),
    description: t("site.meta.description"),
    inLanguage: "pl-PL",
    publisher: publisherJsonLd(),
  },
];

export default function Home() {
  return (
    <>
      <section data-testid="home-hero" className="flex flex-col gap-4 py-4 sm:py-8 lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-8">
        <h1 className={`${H1_CLASS} lg:col-start-1 lg:row-start-1 lg:self-end`}>{t("site.hero.title")}</h1>
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <HeroSentence
          texts={{
            title: t("site.hero.lead"),
            distance: t("calc.common.customKm"),
            time: t("calc.common.time"),
            pace: t("calc.common.perKm"),
            marathon: t("calc.tabs.marathon"),
            invalidDistance: t("calc.common.errors.distance"),
            invalidTime: t("calc.common.errors.time"),
          }}
        />
        </div>
        <div className="flex flex-wrap gap-3 pt-2 lg:col-start-1 lg:row-start-2 lg:self-start">
          <ButtonLink href="/kalkulatory">{t("site.hero.primary")}</ButtonLink>
          <ButtonLink href="/app" variant="secondary">
            {t("site.hero.secondary")}
          </ButtonLink>
        </div>
      </section>

      <ResolutionBanner text={t("site.resolution.text")} cta={t("site.resolution.cta")} />

      <ReturningCard title={t("site.returning.title")} plan={t("site.returning.plan")} journal={t("site.returning.journal")} />

      <section aria-labelledby="start-here" className="flex flex-col gap-3 pb-8">
        <div className="flex items-center gap-4">
          <h2 id="start-here" className="text-lg font-semibold text-ink">
            {t("site.start.title")}
          </h2>
          <RouteLine seed={1} className="max-w-48 flex-1" />
        </div>
        <p className="max-w-prose text-md text-muted">{t("site.start.lead")}</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {HOME_START_LINKS.map((item, i) => {
            const primary = i === 0;
            return (
              <li key={item.href} className={primary ? "sm:col-span-2 lg:col-span-1" : undefined}>
                <Link
                  href={item.href}
                  className={`flex h-full items-start gap-3 p-4 ${
                    primary
                      ? "rounded-card border border-accent bg-accent text-on-accent hover:opacity-90"
                      : `${CARD_SURFACE} hover:border-muted`
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex size-9 shrink-0 items-center justify-center rounded-control ${primary ? "bg-on-accent/15" : "bg-accent-soft text-accent"}`}
                  >
                    <Icon name={item.icon} size={20} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <h3 className={`font-semibold ${primary ? "" : "text-ink"}`}>{t(item.title)}</h3>
                    <p className={`text-md ${primary ? "" : "text-muted"}`}>{t(item.lead)}</p>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="hubs" className="flex flex-col gap-3 pb-8">
        <h2 id="hubs" className="text-lg font-semibold text-ink">
          {t("site.hubs.title")}
        </h2>
        <CardGrid twoUpOnPhone>
          {HOME_HUBS.map((hub, i) => (
            <CardGridItem key={hub.href} fillRow={HOME_HUBS.length % 2 === 1 && i === HOME_HUBS.length - 1}>
              <ContentCard href={hub.href} title={t(hub.title)} description={t(hub.lead)} icon={<Icon name={hub.icon} size={20} />} compactOnPhone />
            </CardGridItem>
          ))}
        </CardGrid>
      </section>

      <section aria-labelledby="today-pick" className="flex flex-col gap-3 pb-8">
        <h2 id="today-pick" className="text-lg font-semibold text-ink">
          {t("site.pick.title")}
        </h2>
        <CardGrid>
          {HOME_PICKS.map((pick) => (
            <CardGridItem key={pick.href}>
              <ContentCard href={pick.href} title={t(pick.title)} description={t(pick.lead)} meta={t(pick.meta)} icon={<Icon name={pick.icon} size={20} />} />
            </CardGridItem>
          ))}
        </CardGrid>
      </section>

      <InstallCard nudge texts={installTexts()} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
