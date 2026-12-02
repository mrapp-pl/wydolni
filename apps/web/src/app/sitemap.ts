import { GLOSSARY, glossarySlug } from "@wydolni/core/glossary";
import type { MetadataRoute } from "next";
import { CATALOG } from "@wydolni/core/catalog";
import { CHANGELOG } from "@wydolni/core/changelog.data";
import { changelogUpdatedAt } from "@wydolni/core/changelog";
import { REP_TIME_TABLE_SLUG, TRACK_TIME_PAGE_DISTANCES_M, trackTimeSlug } from "@wydolni/core/track-splits";
import { DISTANCE_IN_TIME_MINUTES, MILE_PACE_TABLE_SLUG, PACE_TABLE_DISTANCES, distanceInTimeSlug } from "@wydolni/core/pace-table";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { CITY_PAGES } from "@wydolni/core/city-pages";
import { PUBLISHED_PLAN_SLUGS } from "@wydolni/core/plan-page";
import { blogSitemapEntries } from "@wydolni/core/sitemap";
import { isLegalDraft, LEGAL_DOCUMENTS } from "@wydolni/core/legal-documents";
import { unitPath } from "@/components/calc/catalog";
import { CALCULATORS } from "@/components/calc/registry";
import { absoluteUrl } from "@/components/calc/seo";
import { getPublishedPosts } from "@/lib/blog";
import { isRaceIndexable, newYearRaces } from "@wydolni/core/race-catalog";
import { upcomingRaces } from "@wydolni/core/race-catalog";
import { localDay } from "@wydolni/core/local-day";
import { readRouteCatalog } from "@/lib/route-catalog-files";
import { readRaceCatalog } from "@/lib/race-catalog-files";

// Mapa strony: wyłącznie strony publiczne. Panel (/app) jest poza wyszukiwarkami (noindex w app/app/layout.tsx).
// `lastModified` tylko tam, gdzie znamy prawdziwą datę (wpisy bloga, /zmiany) — strony statyczne bez daty go nie mają,
// bo jedna wspólna data na ~110 adresach uczy Google ignorować lastmod (#477).
// Wpisy bloga: tylko opublikowane (getPublishedPosts), z datą ostatniej zmiany.
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number, lastModified: string | null = null): MetadataRoute.Sitemap[number] => ({
    url: absoluteUrl(path),
    changeFrequency: "monthly",
    priority,
    ...(lastModified ? { lastModified } : {}),
  });
  const posts = blogSitemapEntries(
    getPublishedPosts().map(({ frontmatter: f }) => ({ slug: f.slug, date: f.date, reviewed_at: f.reviewed_at })),
  );
  const today = localDay();
  const indexableRaces = readRaceCatalog().filter((r) => isRaceIndexable(r, today));
  return [
    page("/", 1),
    page("/kalkulatory", 0.9),
    ...CALCULATORS.map((c) => page(`/kalkulatory/${c.slug}`, 0.8)),
    page("/narzedzia", 0.8),
    page("/narzedzia/tabliczka-tempa", 0.8),
    page("/narzedzia/marszobieg", 0.8),
    page("/narzedzia/czasy-odcinkow", 0.8),
    page("/narzedzia/stoper-interwalow", 0.8),
    page("/narzedzia/metronom-biegowy", 0.8),
    page("/narzedzia/negative-split", 0.8),
    page("/narzedzia/kibic-na-trasie", 0.8),
    page("/narzedzia/poranek-startu", 0.8),
    page("/narzedzia/tydzien-startu", 0.8),
    page("/narzedzia/porownanie-wynikow", 0.8),
    page("/narzedzia/sztafeta", 0.8),
    page("/narzedzia/trening-grupowy", 0.8),
    page("/narzedzia/konspekt-zajec", 0.8),
    page("/narzedzia/grupy-tempa", 0.8),
    page("/narzedzia/tempo-na-trasie", 0.8),
    page("/kalkulatory/wyzwanie-4-tygodnie", 0.8),
    page("/narzedzia/karta-startu", 0.8),
    page("/plany", 0.8),
    page("/postanowienie", 0.8),
    page("/narzedzia/torba-startowa", 0.7),
    page("/narzedzia/kalendarz-biegowy", 0.7),
    page("/plany/od-zera-do-5-km", 0.8),
    page("/plany/powrot-po-przerwie", 0.8),
    page("/plany/marszobieg-z-wozkiem", 0.8),
    page("/kalkulatory/trail", 0.8),
    page("/poradniki", 0.8),
    page("/poradniki/regeneracja-po-zawodach", 0.7),
    page("/poradniki/tapering-przed-maratonem", 0.7),
    page("/poradniki/pierwszy-start-na-5-km", 0.7),
    page("/poradniki/interwaly-biegowe", 0.7),
    page("/poradniki/pierwszy-polmaraton", 0.7),
    page("/poradniki/jak-zaczac-biegac", 0.7),
    page("/poradniki/pierwsze-10-km", 0.7),
    page("/poradniki/pierwszy-parkrun", 0.7),
    page("/poradniki/nie-dostalem-numeru", 0.7),
    page("/poradniki/bieganie-na-bieznii", 0.7),
    page("/poradniki/bieznia-lekkoatletyczna", 0.7),
    page("/poradniki/jak-czytac-tempo", 0.7),
    page("/poradniki/jak-rozlozyc-tempo-na-dystansie", 0.7),
    page("/poradniki/dziennik-biegowy", 0.7),
    page("/poradniki/bieganie-w-upale", 0.7),
    page("/poradniki/pierwszy-maraton", 0.7),
    page("/poradniki/dojazd-i-nocleg-przed-startem", 0.7),
    page("/poradniki/jak-czytac-plan-treningowy", 0.7),
    page("/poradniki/zajac-na-zawodach", 0.7),
    page("/poradniki/grupa-biegowa-dla-poczatkujacych", 0.7),
    page("/poradniki/sztafeta-jak-zorganizowac", 0.7),
    page("/poradniki/jak-czytac-wyniki-zawodow", 0.7),
    page("/poradniki/bieganie-do-pracy-poradnik", 0.7),
    page("/poradniki/odbior-pakietu-startowego", 0.7),
    page("/poradniki/bieganie-w-deszczu", 0.7),
    page("/poradniki/rozgrzewka-przed-biegiem", 0.7),
    page("/poradniki/co-zabrac-na-zawody-biegowe", 0.7),
    page("/poradniki/jak-zmierzyc-trase-biegowa", 0.7),
    page("/poradniki/zapisy-na-bieg-krok-po-kroku", 0.7),
    page("/poradniki/fale-startowe-na-biegu", 0.7),
    page("/poradniki/jak-wybrac-buty-biegowe", 0.7),
    page("/poradniki/koszt-butow-na-kilometr", 0.7),
    page("/poradniki/jaki-dystans-na-pierwszy-start", 0.7),
    page("/poradniki/ile-tygodni-przygotowan", 0.7),
    page("/poradniki/kategorie-wiekowe-w-biegach", 0.7),
    page("/poradniki/dlugie-wybieganie", 0.7),
    page("/poradniki/jaki-czas-zadeklarowac-na-starcie", 0.7),
    page("/poradniki/ile-razy-w-tygodniu-biegac", 0.7),
    page("/poradniki/ubior-na-bieganie-zima", 0.7),
    page("/poradniki/bieganie-po-zmroku", 0.7),
    page("/poradniki/bieganie-z-psem", 0.7),
    page("/poradniki/bieganie-pod-wiatr", 0.7),
    page("/poradniki/bieganie-pod-gore", 0.7),
    page("/poradniki/profil-wysokosciowy-trasy", 0.7),
    page("/poradniki/jaki-zegarek-do-biegania", 0.7),
    page("/poradniki/bieganie-z-kims-o-innym-tempie", 0.7),
    page("/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", 0.7),
    page("/poradniki/trasa-biegu-gorskiego", 0.7),
    page("/poradniki/wzor-riegela", 0.7),
    page("/poradniki/bieg-noworoczny", 0.7),
    ...PUBLISHED_PLAN_SLUGS.map((slug) => page(`/plany/${slug}`, 0.8)),
    ...CITY_PAGES.map((c) => page(`/bieganie/${c.slug}`, 0.6)),
    page("/plan-na-cel", 0.8),
    page("/tempo", 0.8),
    ...RACE_TARGETS.map((r) => page(`/tempo/${r.slug}`, 0.7)),
    page("/tabela-tempa", 0.8),
    ...PACE_TABLE_DISTANCES.map((d) => page(`/tabela-tempa/${d.slug}`, 0.7)),
    ...DISTANCE_IN_TIME_MINUTES.map((m) => page(`/tabela-tempa/${distanceInTimeSlug(m)}`, 0.7)),
    page("/tabela-tempa/tempo-marszu", 0.7),
    page("/tabela-tempa/km-h-na-min-km", 0.7),
    page("/tabela-tempa/m-s-na-min-km", 0.7),
    page("/tabela-tempa/ile-krokow", 0.7),
    page(`/tabela-tempa/${REP_TIME_TABLE_SLUG}`, 0.7),
    ...TRACK_TIME_PAGE_DISTANCES_M.map((m) => page(`/tabela-tempa/${trackTimeSlug(m)}`, 0.7)),
    page("/tabela-tempa/kadencja-i-dlugosc-kroku", 0.7),
    page(`/tabela-tempa/${MILE_PACE_TABLE_SLUG}`, 0.7),
    page("/tabela-przeliczen-wynikow", 0.7),
    page("/katalog", 0.8),
    page("/slownik", 0.7),
    ...GLOSSARY.map((g) => page(`/slownik/${glossarySlug(g.term)}`, 0.5)),
    page("/pomoz", 0.5),
    page("/dla-klubow", 0.6),
    page("/dla-klubow/plakat", 0.4),
    page("/odznaka", 0.4),
    page("/zmiany", 0.5, changelogUpdatedAt(CHANGELOG)),
    // Pusty katalog startów ma noindex — do mapy strony trafia dopiero z pierwszym startem.
    // Zgodnie z noindex na /starty: w mapie tylko gdy są przyszłe starty (same minione = noindex).
    ...(upcomingRaces(readRaceCatalog(), today).length > 0 ? [page("/starty", 0.6, null)] : []),
    // Hub „Biegi noworoczne” — jak /starty: tylko gdy ma co pokazać (inaczej noindex).
    ...(newYearRaces(readRaceCatalog(), today).races.length > 0 ? [page("/starty/noworoczne", 0.5, null)] : []),
    // Strona startu — tylko przyszłe starty ze świeżymi danymi (isRaceIndexable); reszta ma noindex.
    ...indexableRaces.map((r) => page(`/starty/${r.id}`, 0.5, null)),
    // Pusty katalog tras ma noindex — do mapy strony trafia dopiero z pierwszą trasą.
    ...(readRouteCatalog().length > 0 ? [page("/trasy", 0.6, null)] : []),
    ...CATALOG.map((unit) => page(unitPath(unit.code), 0.6)),
    // Pusty blog = strona bez treści (noindex, patrz blog/page.tsx): do mapy trafia z pierwszym wpisem.
    ...(posts.length > 0 ? [page("/blog", 0.7, posts.map((p) => p.lastModified).sort().at(-1) ?? null)] : []),
    page("/roadmapa", 0.5),
    ...posts.map((p) => page(p.path, 0.6, p.lastModified)),
    // Dokumenty dopiero w wersji finalnej (szkic ma `noindex` — components/legal/LegalDocumentPage.tsx).
    ...LEGAL_DOCUMENTS.filter((doc) => !isLegalDraft(doc, process.env.LEGAL_DOCS_FINAL)).map((doc) => page(doc.path, 0.3, null)),
  ];
}
