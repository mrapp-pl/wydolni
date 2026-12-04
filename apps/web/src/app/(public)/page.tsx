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
import { InstallCard } from "@/components/pwa/InstallCard";
import { installTexts } from "@/components/pwa/install-texts";
import { ResolutionBanner } from "@/components/site/ResolutionBanner";
import { HeroSentence } from "@/components/site/HeroSentence";
import { ReturningCard } from "@/components/site/ReturningCard";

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
      <section className="flex flex-col gap-4 py-4 sm:py-8">
        <h1 className="max-w-prose text-xl font-bold text-ink sm:text-xxl">{t("site.hero.title")}</h1>
        <HeroSentence
          texts={{
            title: t("site.hero.lead"),
            distance: t("site.hero.sentence.distance"),
            time: t("site.hero.sentence.time"),
            summary: t("site.hero.sentence.summary", { distance: "{distance}", time: "{time}" }),
            pace: t("site.hero.sentence.pace"),
            marathon: t("site.hero.sentence.marathon", { time: "{time}" }),
            invalid: t("site.hero.sentence.invalid"),
            more: t("site.hero.sentence.more"),
          }}
        />
        <div className="flex flex-wrap gap-3 pt-2">
          <ButtonLink href="/kalkulatory">{t("site.hero.primary")}</ButtonLink>
          <ButtonLink href="/app" variant="secondary">
            {t("site.hero.secondary")}
          </ButtonLink>
        </div>
      </section>

      <ResolutionBanner text={t("site.resolution.text")} cta={t("site.resolution.cta")} />

      <ReturningCard title={t("site.returning.title")} plan={t("site.returning.plan")} journal={t("site.returning.journal")} />

      <section aria-labelledby="start-here" className="flex flex-col gap-3 pb-8">
        <h2 id="start-here" className="text-lg font-semibold text-ink">
          {t("site.start.title")}
        </h2>
        <p className="max-w-prose text-md text-muted">{t("site.start.lead")}</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {HOME_START_LINKS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex h-full flex-col gap-1 rounded-card border border-line bg-surface p-4 hover:border-muted"
              >
                <h3 className="font-semibold text-ink">{t(item.title)}</h3>
                <p className="text-md text-muted">{t(item.lead)}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="hubs" className="flex flex-col gap-3 pb-8">
        <h2 id="hubs" className="text-lg font-semibold text-ink">
          {t("site.hubs.title")}
        </h2>
        <CardGrid twoUpOnPhone>
          {HOME_HUBS.map((hub) => (
            <CardGridItem key={hub.href}>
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
              <ContentCard variant="thumb" href={pick.href} title={t(pick.title)} description={t(pick.lead)} meta={t(pick.meta)} />
            </CardGridItem>
          ))}
        </CardGrid>
      </section>

      <InstallCard nudge texts={installTexts()} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
