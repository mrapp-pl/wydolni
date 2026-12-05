import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { Disclosure } from "@/components/ui/Disclosure";
import { HubHeader } from "@/components/ui/HubHeader";
import { Icon, type IconName } from "@/components/ui/Icon";
import { OpenOnHash } from "@/components/ui/OpenOnHash";
import { H2_CLASS, PAGE_STACK } from "@/components/ui/layout";
import { SearchField } from "@/components/ui/SearchField";
import { metadata as m11 } from "./bieg-noworoczny/page";
import { metadata as m0 } from "./interwaly-biegowe/page";
import { metadata as m1 } from "./jak-wybrac-buty-biegowe/page";
import { metadata as m2 } from "./jak-zaczac-biegac/page";
import { metadata as m3 } from "./pierwsze-10-km/page";
import { metadata as m4 } from "./pierwszy-polmaraton/page";
import { metadata as m5 } from "./pierwszy-start-na-5-km/page";
import { metadata as m6 } from "./regeneracja-po-zawodach/page";
import { metadata as m7 } from "./tapering-przed-maratonem/page";
import { metadata as m8 } from "./trasa-biegu-gorskiego/page";
import { metadata as m9 } from "./ubior-na-bieganie-zima/page";
import { metadata as m10 } from "./wzor-riegela/page";
import { metadata as m12 } from "./pierwszy-parkrun/page";
import { metadata as m17 } from "./nie-dostalem-numeru/page";
import { metadata as m18 } from "./bieganie-na-bieznii/page";
import { metadata as m16 } from "./grupa-biegowa-dla-poczatkujacych/page";
import { metadata as m13 } from "./jak-czytac-wyniki-zawodow/page";
import { metadata as mVest } from "./plecak-i-kamizelka-biegowa/page";
import { metadata as mRunTypes } from "./rodzaje-biegow/page";
import { metadata as mHoliday } from "./bieganie-na-urlopie/page";
import { metadata as mHeadphones } from "./bieganie-ze-sluchawkami/page";
import { metadata as mRain } from "./bieganie-w-deszczu/page";
import { metadata as mWarm } from "./rozgrzewka-przed-biegiem/page";
import { metadata as mClub } from "./jak-wybrac-klub-biegowy/page";
import { metadata as mEtiquette } from "./etykieta-biegacza/page";
import { metadata as mChk } from "./co-zabrac-na-zawody-biegowe/page";
import { metadata as mMeasure } from "./jak-zmierzyc-trase-biegowa/page";
import { metadata as m21 } from "./odbior-pakietu-startowego/page";
import { metadata as m14 } from "./bieganie-po-zmroku/page";
import { metadata as m15 } from "./bieganie-z-psem/page";
import { metadata as mDayTime } from "./bieganie-rano-czy-wieczorem/page";
import { metadata as mSnowIce } from "./bieganie-po-sniegu-i-lodzie/page";
import { metadata as mMotivation } from "./jak-sie-zmotywowac-do-biegania/page";
import { metadata as m19 } from "./bieznia-lekkoatletyczna/page";
import { metadata as mWind } from "./bieganie-pod-wiatr/page";
import { metadata as mHill } from "./bieganie-pod-gore/page";
import { metadata as mElevation } from "./profil-wysokosciowy-trasy/page";
import { metadata as mWatchBuy } from "./jaki-zegarek-do-biegania/page";
import { metadata as mPair } from "./bieganie-z-kims-o-innym-tempie/page";
import { metadata as mShoeCost } from "./koszt-butow-na-kilometr/page";
import { metadata as mFirstDist } from "./jaki-dystans-na-pierwszy-start/page";
import { metadata as mWatch } from "./dlaczego-zegarek-pokazuje-wiecej-km/page";
import { metadata as m20 } from "./jak-czytac-tempo/page";
import { metadata as mLog } from "./dziennik-biegowy/page";
import { metadata as mPacers } from "./zajac-na-zawodach/page";
import { metadata as mDistances } from "./dystanse-biegowe/page";
import { metadata as mTimeTrial } from "./proba-czasowa-5-km/page";
import { metadata as mEasyPace } from "./jak-wolno-biegac/page";
import { metadata as mSeason } from "./plan-sezonu-biegowego/page";
import { metadata as mTalkTest } from "./tempo-konwersacyjne-test-mowienia/page";
import { metadata as mTempoRun } from "./bieg-tempowy-co-to-jest/page";
import { metadata as mSurfaces } from "./gdzie-biegac-nawierzchnie/page";
import { metadata as mPacing } from "./jak-rozlozyc-tempo-na-dystansie/page";
import { metadata as mPaceBand } from "./jak-czytac-opaske-tempa/page";
import { metadata as mHeat } from "./bieganie-w-upale/page";
import { metadata as mRelay } from "./sztafeta-jak-zorganizowac/page";
import { metadata as mFirstMarathon } from "./pierwszy-maraton/page";
import { metadata as mTravel } from "./dojazd-i-nocleg-przed-startem/page";
import { metadata as mReadPlan } from "./jak-czytac-plan-treningowy/page";
import { metadata as mCommute } from "./bieganie-do-pracy-poradnik/page";
import { FreeNote } from "@/components/site/FreeNote";
import { groupGuides, GROUP_VISIBLE, START_HERE_SLUGS, type GuideGroupId } from "./groups";

const GROUP_ICON: Record<GuideGroupId, IconName> = { start: "run", race: "races", training: "trends", gear: "shoes", conditions: "flame", routes: "goals", other: "blog" };

const PATH = "/poradniki";
const TITLE = tc("guides.hub.title");
const DESCRIPTION = tc("guides.hub.description");
const searchPlaceholder = tc("guides.hub.searchPlaceholder");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Poradniki z własnych metadanych stron — tytuł i opis nie rozjadą się z treścią. Test pilnuje kompletności. */
export const GUIDES = [
  { slug: "interwaly-biegowe", title: text(m0.title), description: text(m0.description) },
  { slug: "jak-wybrac-buty-biegowe", title: text(m1.title), description: text(m1.description) },
  { slug: "jak-zaczac-biegac", title: text(m2.title), description: text(m2.description) },
  { slug: "pierwsze-10-km", title: text(m3.title), description: text(m3.description) },
  { slug: "pierwszy-polmaraton", title: text(m4.title), description: text(m4.description) },
  { slug: "pierwszy-start-na-5-km", title: text(m5.title), description: text(m5.description) },
  { slug: "regeneracja-po-zawodach", title: text(m6.title), description: text(m6.description) },
  { slug: "tapering-przed-maratonem", title: text(m7.title), description: text(m7.description) },
  { slug: "trasa-biegu-gorskiego", title: text(m8.title), description: text(m8.description) },
  { slug: "ubior-na-bieganie-zima", title: text(m9.title), description: text(m9.description) },
  { slug: "wzor-riegela", title: text(m10.title), description: text(m10.description) },
  { slug: "bieg-noworoczny", title: text(m11.title), description: text(m11.description) },
  { slug: "pierwszy-parkrun", title: text(m12.title), description: text(m12.description) },
  { slug: "nie-dostalem-numeru", title: text(m17.title), description: text(m17.description) },
  { slug: "bieganie-na-bieznii", title: text(m18.title), description: text(m18.description) },
  { slug: "bieznia-lekkoatletyczna", title: text(m19.title), description: text(m19.description) },
  { slug: "jak-czytac-tempo", title: text(m20.title), description: text(m20.description) },
  { slug: "dziennik-biegowy", title: text(mLog.title), description: text(mLog.description) },
  { slug: "jak-rozlozyc-tempo-na-dystansie", title: text(mPacing.title), description: text(mPacing.description) },
  { slug: "jak-czytac-opaske-tempa", title: text(mPaceBand.title), description: text(mPaceBand.description) },
  { slug: "bieganie-w-upale", title: text(mHeat.title), description: text(mHeat.description) },
  { slug: "pierwszy-maraton", title: text(mFirstMarathon.title), description: text(mFirstMarathon.description) },
  { slug: "dojazd-i-nocleg-przed-startem", title: text(mTravel.title), description: text(mTravel.description) },
  { slug: "jak-czytac-plan-treningowy", title: text(mReadPlan.title), description: text(mReadPlan.description) },
  { slug: "dystanse-biegowe", title: text(mDistances.title), description: text(mDistances.description) },
  { slug: "zajac-na-zawodach", title: text(mPacers.title), description: text(mPacers.description) },
  { slug: "proba-czasowa-5-km", title: text(mTimeTrial.title), description: text(mTimeTrial.description) },
  { slug: "jak-wolno-biegac", title: text(mEasyPace.title), description: text(mEasyPace.description) },
  { slug: "plan-sezonu-biegowego", title: text(mSeason.title), description: text(mSeason.description) },
  { slug: "tempo-konwersacyjne-test-mowienia", title: text(mTalkTest.title), description: text(mTalkTest.description) },
  { slug: "bieg-tempowy-co-to-jest", title: text(mTempoRun.title), description: text(mTempoRun.description) },
  { slug: "gdzie-biegac-nawierzchnie", title: text(mSurfaces.title), description: text(mSurfaces.description) },
  { slug: "grupa-biegowa-dla-poczatkujacych", title: text(m16.title), description: text(m16.description) },
  { slug: "sztafeta-jak-zorganizowac", title: text(mRelay.title), description: text(mRelay.description) },
  { slug: "jak-czytac-wyniki-zawodow", title: text(m13.title), description: text(m13.description) },
  { slug: "plecak-i-kamizelka-biegowa", title: text(mVest.title), description: text(mVest.description) },
  { slug: "rodzaje-biegow", title: text(mRunTypes.title), description: text(mRunTypes.description) },
  { slug: "bieganie-na-urlopie", title: text(mHoliday.title), description: text(mHoliday.description) },
  { slug: "bieganie-ze-sluchawkami", title: text(mHeadphones.title), description: text(mHeadphones.description) },
  { slug: "bieganie-w-deszczu", title: text(mRain.title), description: text(mRain.description) },
  { slug: "rozgrzewka-przed-biegiem", title: text(mWarm.title), description: text(mWarm.description) },
  { slug: "jak-wybrac-klub-biegowy", title: text(mClub.title), description: text(mClub.description) },
  { slug: "etykieta-biegacza", title: text(mEtiquette.title), description: text(mEtiquette.description) },
  { slug: "co-zabrac-na-zawody-biegowe", title: text(mChk.title), description: text(mChk.description) },
  { slug: "jak-zmierzyc-trase-biegowa", title: text(mMeasure.title), description: text(mMeasure.description) },
  { slug: "bieganie-do-pracy-poradnik", title: text(mCommute.title), description: text(mCommute.description) },
  { slug: "odbior-pakietu-startowego", title: text(m21.title), description: text(m21.description) },
  { slug: "zapisy-na-bieg-krok-po-kroku", title: tc("guides.raceSignup.title"), description: tc("guides.raceSignup.description") },
  { slug: "fartlek-co-to-jest", title: tc("guides.fartlek.title"), description: tc("guides.fartlek.description") },
  { slug: "jak-biegac-szybciej", title: tc("guides.runFaster.title"), description: tc("guides.runFaster.description") },
  { slug: "pierwszy-bieg-na-50-km", title: tc("guides.first50k.title"), description: tc("guides.first50k.description") },
  { slug: "jak-oddychac-podczas-biegania", title: tc("guides.breathing.title"), description: tc("guides.breathing.description") },
  { slug: "fale-startowe-na-biegu", title: tc("guides.startWaves.title"), description: tc("guides.startWaves.description") },
  { slug: "bieganie-po-zmroku", title: text(m14.title), description: text(m14.description) },
  { slug: "bieganie-z-psem", title: text(m15.title), description: text(m15.description) },
  { slug: "bieganie-rano-czy-wieczorem", title: text(mDayTime.title), description: text(mDayTime.description) },
  { slug: "bieganie-po-sniegu-i-lodzie", title: text(mSnowIce.title), description: text(mSnowIce.description) },
  { slug: "jak-sie-zmotywowac-do-biegania", title: text(mMotivation.title), description: text(mMotivation.description) },
  { slug: "bieganie-pod-wiatr", title: text(mWind.title), description: text(mWind.description) },
  { slug: "bieganie-pod-gore", title: text(mHill.title), description: text(mHill.description) },
  { slug: "profil-wysokosciowy-trasy", title: text(mElevation.title), description: text(mElevation.description) },
  { slug: "jaki-zegarek-do-biegania", title: text(mWatchBuy.title), description: text(mWatchBuy.description) },
  { slug: "bieganie-z-kims-o-innym-tempie", title: text(mPair.title), description: text(mPair.description) },
  { slug: "koszt-butow-na-kilometr", title: text(mShoeCost.title), description: text(mShoeCost.description) },
  { slug: "jaki-dystans-na-pierwszy-start", title: text(mFirstDist.title), description: text(mFirstDist.description) },
  // Texts come straight from the tokens: importing the page metadata would pull the plan generator into this listing bundle.
  { slug: "kategorie-wiekowe-w-biegach", title: tc("guides.ageCategories.title"), description: tc("guides.ageCategories.description") },
  { slug: "dlugie-wybieganie", title: tc("guides.longRun.title"), description: tc("guides.longRun.description") },
  { slug: "jaki-czas-zadeklarowac-na-starcie", title: tc("guides.declaredTime.title"), description: tc("guides.declaredTime.description") },
  { slug: "ile-razy-w-tygodniu-biegac", title: tc("guides.runsPerWeek.title"), description: tc("guides.runsPerWeek.description") },
  { slug: "ile-tygodni-przygotowan", title: tc("guides.planWeeks.title"), description: tc("guides.planWeeks.description") },
  { slug: "dlaczego-zegarek-pokazuje-wiecej-km", title: text(mWatch.title), description: text(mWatch.description) },
] as const;

export default function GuidesHubPage() {
  const groups = groupGuides(GUIDES);
  const graph = [
    {
      "@type": "CollectionPage",
      name: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: GUIDES.map((g, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: g.title,
          url: absoluteUrl(`${PATH}/${g.slug}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: tc("guides.hub.name"), path: PATH },
    ]),
  ];
  const bySlug = new Map(GUIDES.map((g) => [g.slug, g]));
  const startHere = START_HERE_SLUGS.map((slug) => bySlug.get(slug)).filter((g) => g !== undefined);
  const groupLabelOf = new Map(groups.flatMap((group) => group.items.map((g) => [g.slug, tc(group.labelKey)] as const)));
  const card = (g: (typeof GUIDES)[number]) => (
    <CardGridItem key={g.slug} searchText={`${g.title} ${g.description}`}>
      <ContentCard href={`${PATH}/${g.slug}`} title={g.title} description={g.description} />
    </CardGridItem>
  );
  return (
    <>
      <HubHeader
        title={tc("guides.hub.name")}
        motif={1}
        lead={tc("guides.hub.lead")}
        search={
          <SearchField
            label={tc("guides.hub.searchLabel")}
            placeholder={searchPlaceholder}
            containerId="guides-list"
            countTemplate={tc("guides.hub.searchCount")}
            emptyText={tc("guides.hub.searchEmpty")}
          />
        }
      />
      <FreeNote />
      <OpenOnHash />
      <section data-search-hide aria-labelledby="guides-start-here" className="flex flex-col gap-3">
        <h2 id="guides-start-here" className={H2_CLASS}>
          {tc("guides.hub.startHere")}
        </h2>
        <CardGrid>
          {startHere.map((g) => (
            <CardGridItem key={g.slug}>
              <ContentCard href={`${PATH}/${g.slug}`} title={g.title} description={tc(`guides.hub.startHereBenefits.${g.slug as (typeof START_HERE_SLUGS)[number]}`)} meta={groupLabelOf.get(g.slug)} />
            </CardGridItem>
          ))}
        </CardGrid>
      </section>
      <div id="guides-list" className="flex flex-col gap-3">
        <h2 data-search-hide className={H2_CLASS}>
          {tc("guides.hub.allTitle")}
        </h2>
        <div className="flex flex-col gap-3">
          {groups.map((group) => {
            const shown = group.items.slice(0, GROUP_VISIBLE);
            const rest = group.items.slice(GROUP_VISIBLE);
            return (
              <section key={group.id} id={group.id} data-search-section aria-labelledby={`guides-${group.id}`} className="flex scroll-mt-4 flex-col gap-2">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="mt-0.5 text-accent">
                    <Icon name={GROUP_ICON[group.id]} size={22} />
                  </span>
                  <div className="flex flex-col">
                    <h3 id={`guides-${group.id}`} className="text-md font-semibold text-ink">
                      {tc(group.labelKey)}
                    </h3>
                    <p className="text-sm text-muted">{tc(`guides.hub.groupHints.${group.id}`)}</p>
                  </div>
                </div>
                <Disclosure summary={tc("guides.hub.showGroup").replace("{count}", String(group.items.length))}>
                  <div className="flex flex-col gap-3">
                    <CardGrid>{shown.map(card)}</CardGrid>
                    {rest.length > 0 ? (
                      <Disclosure summary={tc("guides.hub.showRest").replace("{count}", String(rest.length))}>
                        <CardGrid>{rest.map(card)}</CardGrid>
                      </Disclosure>
                    ) : null}
                  </div>
                </Disclosure>
              </section>
            );
          })}
        </div>
      </div>
      <p className="max-w-prose text-sm text-muted">
        {tc("guides.hub.more")}{" "}
        <Link href="/plany" className="text-accent underline underline-offset-2">
          {tc("guides.hub.plans")}
        </Link>
        ,{" "}
        <Link href="/kalkulatory" className="text-accent underline underline-offset-2">
          {tc("guides.hub.calculators")}
        </Link>
        ,{" "}
        <Link href="/slownik" className="text-accent underline underline-offset-2">
          {tc("guides.hub.glossary")}
        </Link>
        .
      </p>
      <CalcSuggestLink />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
