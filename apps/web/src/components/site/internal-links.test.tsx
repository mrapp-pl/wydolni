import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PlanyHubPage from "@/app/(public)/plany/page";
import RegenerationGuide from "@/app/(public)/poradniki/regeneracja-po-zawodach/page";
import TaperingGuide from "@/app/(public)/poradniki/tapering-przed-maratonem/page";
import sitemap from "@/app/sitemap";
import { getPublishedPosts } from "@/lib/blog";
import { RelatedPages } from "@/components/calc/CalcIndex";
import { SiteFooter } from "./SiteFooter";

// Linkowanie wewnętrzne (#780): poradniki i strony informacyjne nie mogą być sierotami — każda z poniższych stron
// ma co najmniej 2 linki przychodzące z publicznych stron (huby, stopka, inne poradniki).
const links = (el: React.ReactElement) =>
  new Set([...renderToStaticMarkup(el).matchAll(/href="(\/[^"#?]*)"/g)].map((m) => m[1]!));

const SOURCES: Record<string, Set<string>> = {
  "/plany": links(<PlanyHubPage />),
  "stopka": links(<SiteFooter />),
  "/kalkulatory (powiązane)": links(<RelatedPages />),
  "/poradniki/tapering-przed-maratonem": links(<TaperingGuide />),
  "/poradniki/regeneracja-po-zawodach": links(<RegenerationGuide />),
};

const incoming = (target: string, self?: string) =>
  Object.entries(SOURCES).filter(([name, set]) => name !== self && set.has(target)).map(([name]) => name);

// [adres, minimalna liczba linków przychodzących ze źródeł powyżej]
const TARGETS: [string, number][] = [
  ["/poradniki/tapering-przed-maratonem", 2],
  ["/poradniki/regeneracja-po-zawodach", 2],
  ["/slownik", 2],
  ["/tabela-przeliczen-wynikow", 1],
  ["/plany", 1],
  ["/plan-na-cel", 2],
];

// /starty jest poza sitemap, dopóki katalog nie ma przyszłych startów (sitemap.ts) — stopka i menu linkują go zawsze.
// Dokumenty prawne są poza sitemap do wersji finalnej (patrz sitemap-routes.test.ts).
const SKIP = /^\/(app|starty|_next|zmiany|blog\/rss\.xml|pomoz|zastrzezenia|prywatnosc|regulamin|zasady-spolecznosci)(\/|$)/;

describe("linkowanie wewnętrzne", () => {
  it.each(TARGETS)("%s ma co najmniej %i link(i) przychodzące", (target, min) => {
    const from = incoming(target, target);
    expect(from.length, `${target} ← ${from.join(", ") || "brak"}`).toBeGreaterThanOrEqual(min);
  });

  it("wszystkie linki ze źródeł prowadzą do stron z sitemap (lub strony głównej, aplikacji i dokumentów prawnych)", () => {
    const urls = new Set(sitemap().map((e) => new URL(e.url).pathname));
    for (const [name, set] of Object.entries(SOURCES)) {
      for (const href of set) {
        if (href === "/" || SKIP.test(href)) continue;
        if (href === "/blog" && getPublishedPosts().length === 0) continue; // pusty blog jest poza sitemap (sitemap.ts)
        expect(urls.has(href), `${name} → ${href}`).toBe(true);
      }
    }
  });
});
