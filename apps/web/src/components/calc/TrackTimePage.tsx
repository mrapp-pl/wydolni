import type { Metadata } from "next";
import Link from "next/link";
import { trackLapsLabel, trackTimeLabel, trackTimeSlug, trackTimeTable, trackTimeTsv, type TrackTimePageDistanceM } from "@wydolni/core/track-splits";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SectionTitle } from "@/components/ui/SectionTitle";

const pillClass = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";
const key = (field: string) => `calc.paceTable.trackTime.${field}` as ContentKey;

/** Texts of a single-distance track page; every number comes from core. */
function params(distanceM: number) {
  return { m: distanceM, example: trackTimeLabel(300, distanceM), factor: String(distanceM / 1000).replace(".", ","), laps: trackLapsLabel(distanceM) };
}

export function trackTimeMetadata(distanceM: TrackTimePageDistanceM): Metadata {
  const p = params(distanceM);
  const title = tc(key("title"), p);
  const description = tc(key("description"), p);
  const url = absoluteUrl(`/tabela-tempa/${trackTimeSlug(distanceM)}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

/** Tabela tempo → czas na jednym odcinku bieżni (200–5000 m). */
export function TrackTimePage({ distanceM }: { distanceM: TrackTimePageDistanceM }) {
  const p = params(distanceM);
  const path = `/tabela-tempa/${trackTimeSlug(distanceM)}`;
  const title = tc(key("title"), p);
  const caption = tc(key("caption"), p);
  const rows = trackTimeTable(distanceM);
  const faq = [1, 2, 3, 4].map((n) => ({ q: tc(key(`faq${n}q`), p), a: tc(key(`faq${n}a`), p) }));
  const links = [
    { href: calcPath("trackSplits"), label: tc("calc.paceTable.repTable.linkTrackSplits") },
    { href: calcPath("trackLaps"), label: tc("calc.paceTable.repTable.linkTrackLaps") },
    { href: calcPath("pace"), label: tc("calc.paceTable.linkPace") },
    { href: "/tabela-tempa", label: tc("calc.paceTable.homeCrumb") },
  ];
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: tc("calc.paceTable.homeCrumb"), path: "/tabela-tempa" },
    { name: tc(key("name"), p), path },
  ];
  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: tc(key("description"), p),
      url: absoluteUrl(path),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={tc(key("lead"), p)} />
      <FreeNote />
      <Card>
        <ScrollRegion label={caption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc(key("colPace"))}</th>
                <th scope="col" className="py-2 font-medium">{tc(key("colTime"), p)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.paceSecPerKm} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{r.pace}</th>
                  <td className="py-2 tabular-nums text-ink">{r.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <div className="print:hidden">
        <CopyCodeButton
          code={trackTimeTsv(distanceM, [tc(key("colPace")), tc(key("colTime"), p)])}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{tc(key("disclaimer"))}</p>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{tc(key("faqTitle"))}</SectionTitle>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <SectionTitle size="lg">{tc("calc.paceTable.linksTitle")}</SectionTitle>
        <ul className="flex flex-wrap gap-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={pillClass}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
