import type { Metadata } from "next";
import Link from "next/link";
import { slopePace } from "@wydolni/core/treadmill";
import { formatPace } from "@wydolni/core/time";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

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
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.elevationProfile.title"),
    description: tc("guides.elevationProfile.description"),
    images: [OG_IMAGE],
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
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.hub.name"), path: "/poradniki" },
      { name: tc("guides.elevationProfile.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.elevationProfile.name")} lead={tc("guides.elevationProfile.lead")} />
      <RelatedContent refs={relatedForGuide("profil-wysokosciowy-trasy")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.elevationProfile.disclaimer")}</GuideNote>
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
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.elevationProfile.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.elevationProfile.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.elevationProfile.faqTitle")}</h2>
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
