import { readTracks } from "@/lib/track-files";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isRaceIndexable, newYearRaces, RACE_SEASONS, raceSeasonRaces, upcomingRaces } from "@wydolni/core/race-catalog";
import { localDay } from "@wydolni/core/local-day";
import { getPublishedPosts } from "@/lib/blog";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { readRouteCatalog } from "@/lib/route-catalog-files";
import sitemap from "./sitemap";

// Kompletność sitemap względem tras: każda statyczna strona z `app/(public)` musi być w sitemap
// (albo na jawnej liście wyjątków z powodem). Nowa strona publiczna bez wpisu = czerwony test.
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "(public)");

/** Strony publiczne celowo poza sitemap (formularze konta, strony wejścia, dokumenty — te ma sitemap z LEGAL_DOCUMENTS). */
const NOT_IN_SITEMAP: Record<string, string> = {
  "/logowanie": "formularz konta, bez wartości w wyszukiwarce",
  "/logowanie/nowe-haslo": "formularz konta",
  "/logowanie/reset": "formularz konta",
  "/rejestracja": "formularz konta (rejestracja domyślnie wyłączona)",
  "/witaj": "strona wejścia po zalogowaniu",
  "/prywatnosc": "dokument prawny — w sitemap dopiero w wersji finalnej (LEGAL_DOCS_FINAL)",
  "/regulamin": "dokument prawny — j.w.",
  "/zasady-spolecznosci": "dokument prawny — j.w.",
  "/zastrzezenia": "dokument prawny — j.w.",
  "/szukaj": "wyniki zależą od zapytania — noindex, poza sitemap",
  "/starty": "w sitemap tylko gdy są przyszłe starty (brak = noindex, patrz sitemap.ts)",
  "/biegi-cykliczne": "w sitemap tylko gdy są świeże wpisy (brak = noindex, patrz sitemap.ts)",
  "/starty/noworoczne": "w sitemap tylko gdy są noworoczne starty (brak = noindex, patrz sitemap.ts)",
  "/starty/majowka": "w sitemap tylko gdy są starty sezonu (brak = noindex, patrz sitemap.ts)",
  "/starty/11-listopada": "w sitemap tylko gdy są starty sezonu (brak = noindex, patrz sitemap.ts)",
  "/starty/mikolajkowe": "w sitemap tylko gdy są starty sezonu (brak = noindex, patrz sitemap.ts)",
  "/starty/sylwestrowe": "w sitemap tylko gdy są starty sezonu (brak = noindex, patrz sitemap.ts)",
  "/bieznie": "w sitemap tylko gdy katalog bieżni ma wpisy (pusty = noindex, patrz sitemap.ts)",
  "/trasy": "w sitemap tylko gdy katalog tras ma wpisy (pusty = noindex, patrz sitemap.ts)",
  ...(getPublishedPosts().length === 0 ? { "/blog": "pusty blog = noindex i poza sitemap do pierwszego wpisu (patrz sitemap.ts)" } : {}),
};

/** Wyjątki zależne od danych: obecność w sitemap zależy od zawartości katalogu, więc nie jest błędem w żadną stronę. */
const CONDITIONAL_EXCEPTIONS = new Set(["/starty", "/biegi-cykliczne", "/starty/noworoczne", "/starty/majowka", "/starty/11-listopada", "/starty/mikolajkowe", "/starty/sylwestrowe", "/trasy", "/bieznie"]);

function staticRoutes(dir = PUBLIC_DIR, prefix = ""): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const seg = e.name;
    if (seg.startsWith("[")) continue; // trasy dynamiczne sprawdza test niżej
    const route = seg.startsWith("(") ? prefix : `${prefix}/${seg}`;
    if (fs.existsSync(path.join(dir, seg, "page.tsx"))) out.push(route);
    out.push(...staticRoutes(path.join(dir, seg), route));
  }
  return out;
}

describe("sitemap kompletny względem tras", () => {
  const urls = new Set(sitemap().map((e) => new URL(e.url).pathname.replace(/^$/, "/")));
  const routes = ["/", ...staticRoutes()];

  it("znajduje trasy statyczne (zabezpieczenie przed zmianą układu katalogów)", () => {
    expect(routes.length).toBeGreaterThan(15);
  });

  it("każda statyczna strona publiczna jest w sitemap albo ma wpisany powód wyjątku", () => {
    const missing = routes.filter((r) => !urls.has(r) && !(r in NOT_IN_SITEMAP));
    expect(missing, `brak w sitemap.ts: ${missing.join(", ")}`).toEqual([]);
  });

  it("lista wyjątków nie zawiera stron, które już są w sitemap albo już nie istnieją", () => {
    // Wyjątki zależne od danych (patrz CONDITIONAL_EXCEPTIONS) mogą być w sitemap — sprawdza je test niżej.
    const stale = Object.keys(NOT_IN_SITEMAP).filter(
      (r) => !routes.includes(r) || (urls.has(r) && !/prywatnosc|regulamin|zasady|zastrzezenia/.test(r) && !CONDITIONAL_EXCEPTIONS.has(r)),
    );
    expect(stale).toEqual([]);
  });

  it("/starty jest w sitemap wtedy i tylko wtedy, gdy są przyszłe starty (spójnie z noindex strony; niezależnie od zawartości content/starty)", () => {
    expect(urls.has("/starty")).toBe(upcomingRaces(readRaceCatalog(), localDay()).length > 0);
  });

  it("/starty/noworoczne jest w sitemap wtedy i tylko wtedy, gdy są noworoczne starty (spójnie z noindex strony)", () => {
    expect(urls.has("/starty/noworoczne")).toBe(newYearRaces(readRaceCatalog(), localDay()).races.length > 0);
  });

  it("sezonowe listy startów są w sitemap wtedy i tylko wtedy, gdy mają starty", () => {
    for (const season of RACE_SEASONS) {
      expect(urls.has(`/starty/${season.id}`), season.id).toBe(raceSeasonRaces(readRaceCatalog(), season.id, localDay()).races.length > 0);
    }
  });

  it("strony /starty/[id] są w sitemap tylko dla przyszłych startów ze świeżymi danymi (także gdy katalog jest pusty)", () => {
    const today = localDay();
    const expected = readRaceCatalog()
      .filter((r) => isRaceIndexable(r, today))
      .map((r) => `/starty/${r.id}`)
      .sort();
    const actual = [...urls].filter((u) => u.startsWith("/starty/") && u !== "/starty/noworoczne" && !RACE_SEASONS.some((s) => u === `/starty/${s.id}`)).sort();
    expect(actual).toEqual(expected);
  });

  it("/trasy jest w sitemap wtedy i tylko wtedy, gdy katalog tras ma wpisy", () => {
    expect(urls.has("/trasy")).toBe(readRouteCatalog().length > 0);
  });

  it("/bieznie jest w sitemap wtedy i tylko wtedy, gdy katalog bieżni ma wpisy", () => {
    expect(urls.has("/bieznie")).toBe(readTracks().length > 0);
  });

  it("każdy wpis sitemap wskazuje na istniejącą trasę (statyczną lub dynamiczną) pod www.wydolni.pl", () => {
    const dynamicRoots = ["/bieganie", "/blog", "/kalkulatory", "/katalog", "/plany", "/slownik", "/tabela-tempa", "/tempo", "/starty"];
    for (const e of sitemap()) {
      const u = new URL(e.url);
      expect(u.origin, e.url).toBe("https://www.wydolni.pl");
      const p = u.pathname;
      expect(routes.includes(p) || dynamicRoots.some((r) => p.startsWith(r + "/")), p).toBe(true);
    }
  });

  it("w sitemap nie ma duplikatów ani adresów prywatnych", () => {
    const all = sitemap().map((e) => e.url);
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((u) => /\/(app|admin|api)(\/|$)/.test(u))).toEqual([]);
  });
});
