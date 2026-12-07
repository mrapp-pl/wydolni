import Link from "next/link";
import { glossaryBySlug } from "@wydolni/core/glossary";
import { RELATED_MAX, type RelatedRef } from "@wydolni/core/related-content";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const g = (key: string) => () => tc(`guides.${key}.title` as ContentKey);

/** Guide slug (`/poradniki/<slug>`) → link label. A test checks that every guide in the "see also" mapping is listed here. */
export const GUIDE_LABELS: Readonly<Record<string, () => string>> = {
  "bieg-noworoczny": g("newYearRun"),
  "grupa-biegowa-dla-poczatkujacych": g("runningGroup"),
  "ile-razy-w-tygodniu-biegac": g("runsPerWeek"),
  "jak-rozlozyc-tempo-na-dystansie": g("pacingSplits"),
  "jak-wybrac-buty-biegowe": g("shoes"),
  "jak-wybrac-klub-biegowy": g("clubChoice"),
  "etykieta-biegacza": g("runningEtiquette"),
  "bieganie-z-psem": g("dogRun"),
  "bieganie-po-sniegu-i-lodzie": g("snowIce"),
  "jak-sie-zmotywowac-do-biegania": g("motivation"),
  "bieganie-rano-czy-wieczorem": g("dayTime"),
  "jak-zaczac-biegac": g("startRunning"),
  "jaki-czas-zadeklarowac-na-starcie": g("declaredTime"),
  "pierwszy-maraton": g("firstMarathon"),
  "rozgrzewka-przed-biegiem": g("warmUp"),
  "bieganie-na-bieznii": g("treadmill"),
  "proba-czasowa-5-km": g("timeTrial"),
  "jak-wolno-biegac": g("easyPace"),
  "tempo-konwersacyjne-test-mowienia": g("talkTest"),
  "plan-sezonu-biegowego": g("seasonPlan"),
  "bieg-tempowy-co-to-jest": g("tempoRun"),
  "jak-czytac-plan-treningowy": g("readPlan"),
  "gdzie-biegac-nawierzchnie": g("surfaces"),
  "bieganie-po-zmroku": g("darkRun"),
  "bieganie-ze-sluchawkami": g("headphones"),
  "plecak-i-kamizelka-biegowa": g("vest"),
  "rodzaje-biegow": g("runTypes"),
  "bieganie-na-urlopie": g("travel"),
  "bieganie-pod-gore": g("hillRun"),
  "profil-wysokosciowy-trasy": g("elevationProfile"),
  "jaki-zegarek-do-biegania": g("watchBuy"),
  "bieganie-z-kims-o-innym-tempie": g("pairRun"),
  "dlaczego-zegarek-pokazuje-wiecej-km": g("watchDistance"),
  "interwaly-biegowe": g("intervals"),
  "jak-czytac-tempo": g("readPace"),
  "jak-czytac-wyniki-zawodow": g("raceResults"),
  "bieznia-lekkoatletyczna": g("track"),
  "pierwsze-10-km": g("first10k"),
  "pierwszy-polmaraton": g("firstHalf"),
  "pierwszy-start-na-5-km": g("firstRace5k"),
  "regeneracja-po-zawodach": () => t("recovery.title"),
  "tapering-przed-maratonem": g("tapering"),
  "trasa-biegu-gorskiego": () => t("trailGuide.title"),
  "ubior-na-bieganie-zima": g("winterOutfit"),
  "wzor-riegela": g("riegel"),
  "bieganie-do-pracy-poradnik": g("runCommute"),
  "bieganie-pod-wiatr": g("windRun"),
  "bieganie-w-deszczu": g("rain"),
  "bieganie-w-upale": g("heatRunning"),
  "co-zabrac-na-zawody-biegowe": g("raceChecklist"),
  "dlugie-wybieganie": g("longRun"),
  "dojazd-i-nocleg-przed-startem": g("travelBeforeRace"),
  "dziennik-biegowy": g("runningLog"),
  "fale-startowe-na-biegu": g("startWaves"),
  "fartlek-co-to-jest": g("fartlek"),
  "jak-biegac-szybciej": g("runFaster"),
  "pierwszy-bieg-na-50-km": g("first50k"),
  "jak-oddychac-podczas-biegania": g("breathing"),
  "ile-tygodni-przygotowan": g("planWeeks"),
  "jak-czytac-opaske-tempa": g("paceBandGuide"),
  "jak-zmierzyc-trase-biegowa": g("measureRoute"),
  "jaki-dystans-na-pierwszy-start": g("firstRaceDistance"),
  "kategorie-wiekowe-w-biegach": g("ageCategories"),
  "koszt-butow-na-kilometr": g("shoeCostGuide"),
  "nie-dostalem-numeru": g("noBib"),
  "odbior-pakietu-startowego": g("racePack"),
  "pierwszy-parkrun": g("parkrun"),
  "sztafeta-jak-zorganizowac": g("relayGuide"),
  "zajac-na-zawodach": g("pacers"),
  "dystanse-biegowe": g("distancesGuide"),
  "zapisy-na-bieg-krok-po-kroku": g("raceSignup"),
};

/** Link target and label for a reference; null when the target is unknown. */
export function relatedLink(ref: RelatedRef): { href: string; label: string } | null {
  if (ref.kind === "guide") {
    const label = GUIDE_LABELS[ref.slug];
    return label ? { href: `/poradniki/${ref.slug}`, label: label() } : null;
  }
  const entry = glossaryBySlug(ref.slug);
  return entry ? { href: `/slownik/${ref.slug}`, label: entry.term } : null;
}

/** Up to RELATED_MAX links, skipping targets the page already links (`exclude` = hrefs) and unknown ones. */
export function relatedLinks(refs: readonly RelatedRef[], exclude: readonly string[] = []): { href: string; label: string }[] {
  const seen = new Set(exclude);
  const out: { href: string; label: string }[] = [];
  for (const ref of refs) {
    const link = relatedLink(ref);
    if (!link || seen.has(link.href)) continue;
    seen.add(link.href);
    out.push(link);
    if (out.length === RELATED_MAX) break;
  }
  return out;
}

/** "Zobacz też": guides and glossary terms related to the page; renders nothing when there is nothing to show. */
export function RelatedContent({ refs, exclude }: { refs: readonly RelatedRef[]; exclude?: readonly string[] }) {
  const links = relatedLinks(refs, exclude);
  if (links.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle size="lg">{tc("calc.related.title")}</SectionTitle>
      <ul className="flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
