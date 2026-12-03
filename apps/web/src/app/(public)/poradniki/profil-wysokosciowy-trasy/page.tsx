import type { Metadata } from "next";
import { slopePace } from "@wydolni/core/treadmill";
import { formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";

const PATH = "/poradniki/profil-wysokosciowy-trasy";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Worked example: 100 m of gain over 2 km, flat pace 6:00 min/km. */
const EXAMPLE = { gainM: 100, distanceM: 2000, flatPaceS: 360 } as const;

export const metadata: Metadata = {
  title: tc("guides.elevationProfile.title"),
  description: tc("guides.elevationProfile.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.elevationProfile.title"),
    description: tc("guides.elevationProfile.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.elevationProfile.title"),
    description: tc("guides.elevationProfile.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.elevationProfile.faq.q${n}`),
  a: tc(`guides.elevationProfile.faq.a${n}`),
}));

const TOOLS = [
  ["/narzedzia/tempo-na-trasie", "toolRoute"],
  [calcPath("routeGrade"), "toolGrade"],
  ["/poradniki/bieganie-pod-gore", "toolHill"],
  ["/poradniki/jak-rozlozyc-tempo-na-dystansie", "toolPacing"],
] as const;

type SectionName = "read" | "grade" | "effort" | "tool" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.elevationProfile.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.elevationProfile.${name}Body`)}</p>
    </section>
  );
}

export default function ElevationProfileGuidePage() {
  const gradePercent = (EXAMPLE.gainM / EXAMPLE.distanceM) * 100;
  const sp = slopePace(EXAMPLE.flatPaceS, gradePercent);
  if (!sp) throw new Error("elevation-profile example is out of the slopePace range");
  const graph = [
    articleJsonLd({
      headline: tc("guides.elevationProfile.title"),
      description: tc("guides.elevationProfile.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.elevationProfile.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("profil-wysokosciowy-trasy")}
        title={tc("guides.elevationProfile.name")}
        path={PATH}
        lead={tc("guides.elevationProfile.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.elevationProfile.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.elevationProfile.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.elevationProfile.faqTitle"), items: FAQ }}
      >
      <Section name="read" />
      <Section name="grade" />
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.elevationProfile.exampleTitle")}</h2>
        <p className="text-md text-ink">
          {tc("guides.elevationProfile.exampleBody", {
            grade: String(gradePercent),
            flat: formatPace(EXAMPLE.flatPaceS),
            slope: formatPace(sp.paceSecPerKm),
            delta: String(sp.deltaSecPerKm),
          })}
        </p>
      </section>
      <Section name="effort" />
      <Section name="tool" />
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
