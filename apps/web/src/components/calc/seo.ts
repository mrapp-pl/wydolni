// Adres serwisu i dane strukturalne (JSON-LD) stron publicznych kalkulatorów i katalogu.
// JSON-LD bez ocen (aggregateRating) — nie zbieramy recenzji. Cena tylko jako darmowa oferta (price "0").

import type { Metadata } from "next";
import { safeJsonLd } from "@wydolni/core/json-ld";
import { resolveSiteUrl } from "@wydolni/core/site";
import { t } from "@wydolni/ui-tokens/i18n";

/**
 * Adres kanoniczny (www.wydolni.pl); w podglądach można nadpisać zmienną środowiskową.
 * Jedno źródło dla całej witryny (strony, sitemap, blog, RSS): NEXT_PUBLIC_SITE_URL, a gdy jej brak — SITE_URL.
 */
export const siteBaseUrl = () => resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.SITE_URL);

export const SITE_URL = siteBaseUrl();

export const absoluteUrl = (path: string) => `${SITE_URL}${path === "/" ? "" : path}`;

type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** Stały `@id` wydawcy — inne grafy mogą odwoływać się do niego zamiast powtarzać dane. */
export const publisherId = () => `${SITE_URL}/#organization`;

/** Data ostatniej zmiany treści stron szablonowych (RRRR-MM-DD) — do `dateModified` w JSON-LD; aktualizuj przy zmianie szablonów. */
export const CONTENT_MODIFIED = "2026-12-01";

export const publisherJsonLd = () => ({
  "@type": "Organization",
  "@id": publisherId(),
  name: t("app.name"),
  url: SITE_URL,
  logo: absoluteUrl("/icon-512.png"),
});

export interface WebApplicationInput {
  name: string;
  description: string;
  /** Page path starting with `/`; the absolute URL is derived from it. */
  path: string;
  alternateName?: string;
  browserRequirements?: string;
}

/**
 * schema.org WebApplication for a free calculator or tool page. Static page data only —
 * no user data, no ratings. The app is free forever, so the single offer has price "0".
 */
export function webApplicationJsonLd({ name, description, path, alternateName, browserRequirements }: WebApplicationInput) {
  return {
    "@type": "WebApplication",
    name,
    ...(alternateName ? { alternateName } : {}),
    description,
    url: absoluteUrl(path),
    applicationCategory: "SportsApplication",
    operatingSystem: "Web",
    ...(browserRequirements ? { browserRequirements } : {}),
    inLanguage: "pl-PL",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "PLN" },
    publisher: publisherJsonLd(),
  };
}

/** Skrypt JSON-LD (z ucieczką `<`, żeby treść nie mogła zamknąć znacznika). */
export function jsonLdHtml(graph: readonly (object | null)[]): { __html: string } {
  return { __html: safeJsonLd({ "@context": "https://schema.org", "@graph": graph.filter((n) => n !== null) }) };
}

/** Domyślny obrazek podglądu linku (`app/opengraph-image.tsx`); strona z własnym `openGraph` musi go podać, bo Next nie łączy tych pól. */
export const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Wydolni: darmowa aplikacja biegowa" };

export interface PageMetadataInput {
  title: string;
  description: string;
  /** Ścieżka strony (z `/`), np. `/kalkulatory/tempo-czas-dystans`; adres kanoniczny liczymy z niej. */
  path: string;
  type?: "website" | "article";
  /** Obraz podglądu; domyślnie `OG_IMAGE`. `null` = bez jawnego obrazu (segment ma własny `opengraph-image.tsx`). */
  image?: typeof OG_IMAGE | null;
  /** Tylko dla `type: "article"`: data publikacji (RRRR-MM-DD). */
  publishedTime?: string;
}

/**
 * Wspólne metadane strony publicznej: title, description, canonical, Open Graph i Twitter (z obrazem).
 * Jeden blok zamiast kopiowanego w każdym pliku — strona z własnym `openGraph.images` nie traci `twitter:image`.
 */
/** `<link rel="alternate" type="application/rss+xml">` for the blog feed, to merge into `alternates.types`. */
export const blogRssAlternate = () => ({
  "application/rss+xml": [{ url: absoluteUrl("/blog/rss.xml"), title: t("blog.rss.title") }],
});

export function pageMetadata({ title, description, path, type = "website", image = OG_IMAGE, publishedTime }: PageMetadataInput): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      locale: "pl_PL",
      type,
      ...(image ? { images: [image] } : {}),
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
    },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
  };
}

export interface ArticleJsonLdInput {
  headline: string;
  description: string;
  /** Page path starting with `/`; the absolute URL is derived from it. */
  path: string;
  /** Dates as `YYYY-MM-DD`. */
  datePublished: string;
  dateModified: string;
}

/**
 * schema.org Article for a guide or plan page: absolute `url`/`mainEntityOfPage`, a preview `image`
 * (Google asks for one for Article rich results), the site as `author` and `publisher`. No ratings.
 */
export function articleJsonLd({ headline, description, path, datePublished, dateModified }: ArticleJsonLdInput) {
  const url = absoluteUrl(path);
  return {
    "@type": "Article",
    headline,
    description,
    url,
    mainEntityOfPage: url,
    image: [absoluteUrl(OG_IMAGE.url)],
    inLanguage: "pl-PL",
    isAccessibleForFree: true,
    datePublished,
    dateModified,
    author: { "@type": "Organization", "@id": publisherId(), name: t("app.name"), url: SITE_URL },
    publisher: publisherJsonLd(),
  };
}
