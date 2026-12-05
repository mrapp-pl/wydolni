import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { plBieznie as x } from "./texts";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  jsonLdHtml,
  OG_IMAGE,
} from "@/components/calc/seo";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { TrackList } from "@/components/tracks/TrackList";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { readCityPages } from "@/lib/city-catalog-files";
import { readTracks } from "@/lib/track-files";
import { plTrackBuilder } from "../pomoz/dodaj-bieznie/texts";

const PATH = "/bieznie";
const TITLE = x.title;
const DESCRIPTION = x.description;

export const instant = false;

// Empty directory = noindex (same rule as /trasy); the sitemap entry appears with the first entry.
export function generateMetadata(): Metadata {
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: absoluteUrl(PATH) },
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      locale: "pl_PL",
      type: "website",
      images: [OG_IMAGE],
    },
    ...(readTracks().length === 0
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

/** Tracks directory built from content/bieznie; empty until verified entries are added (then the page is also left out of the sitemap). */
export default function TracksPage() {
  const tracks = readTracks();
  const cityNames = Object.fromEntries(
    readCityPages().map((c) => [c.slug, c.name]),
  );
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: x.crumb, path: PATH },
  ];
  const graph = [
    {
      "@type": "CollectionPage",
      name: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
    },
    breadcrumbJsonLd(crumbs),
  ];
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={x.h1} lead={x.lead} />
      {tracks.length === 0 ? (
        <p className="max-w-prose text-md text-muted">{x.empty}</p>
      ) : (
        <TrackList tracks={tracks} cityNames={cityNames} labels={x} />
      )}
      <HealthDisclaimer kind="general" />
      <p className="max-w-prose text-sm text-muted">
        {x.disclaimer}
      </p>
      <p className="max-w-prose text-sm">
        <Link
          href="/pomoz"
          className="text-accent underline underline-offset-2"
        >
          {x.add}
        </Link>
      </p>
      <p className="max-w-prose text-sm">
        <Link href="/pomoz/dodaj-bieznie" className="text-accent underline underline-offset-2">
          {plTrackBuilder.link}
        </Link>
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLdHtml(graph)}
      />
    </>
  );
}
