import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GLOSSARY, glossaryBySlug, glossaryMetaDescription, glossaryNeighbours, glossaryRelated, glossarySlug } from "@wydolni/core/glossary";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";
import { ContentCard } from "@/components/ui/ContentCard";
import { LIST_STACK } from "@/components/ui/layout";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { PRERENDERED, prerenderSubset } from "@/lib/prerender";

// Zamknięta lista adresów: nieznany adres → HTTP 404 z `noindex`.
// Przy budowie tylko wybrane adresy (lib/prerender.ts); pozostałe renderują się przy pierwszym wejściu i trafiają do pamięci ISR.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return prerenderSubset(GLOSSARY.map((g) => glossarySlug(g.term)), PRERENDERED.slownik).map((slug) => ({ slug }));
}

const pathOf = (slug: string) => `/slownik/${slug}`;

export async function generateMetadata({ params }: PageProps<"/slownik/[slug]">): Promise<Metadata> {
  const slug = (await params).slug;
  const entry = glossaryBySlug(slug);
  if (!entry) return { title: t("site.notFound.title"), robots: { index: false } };
  return pageMetadata({
    title: t("calc.glossary.termTitle", { term: entry.term }),
    description: glossaryMetaDescription(entry),
    path: pathOf(slug),
    image: null, // from this segment's opengraph-image.tsx
  });
}

const linkClass = "inline-flex min-h-11 items-center font-semibold text-accent underline";

export default async function GlossaryTermPage({ params }: PageProps<"/slownik/[slug]">) {
  const slug = (await params).slug;
  const entry = glossaryBySlug(slug);
  if (!entry) notFound();
  const path = pathOf(slug);
  const { prev, next } = glossaryNeighbours(entry);
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("calc.glossary.name"), path: "/slownik" },
    { name: entry.term, path },
  ];
  const related = glossaryRelated(entry);
  const graph = [
    {
      "@type": "DefinedTerm",
      name: entry.term,
      description: entry.definition,
      url: absoluteUrl(path),
      inLanguage: "pl-PL",
      inDefinedTermSet: absoluteUrl("/slownik"),
    },
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("calc.common.crumbsLabel")} />
      <PageHeader title={entry.term} lead={t("calc.glossary.termLead")} />
      <FreeNote />
      <section aria-labelledby="definition" className="flex max-w-prose flex-col gap-1 rounded-card bg-accent-soft p-4">
        <h2 id="definition" className="text-sm font-semibold text-accent">{t("site.article.inShort")}</h2>
        <p className="text-md text-ink">{entry.definition}</p>
      </section>
      <Card as="div" className={`${CARD_LINKED} flex max-w-prose flex-col gap-1`}>
        <h2 className="text-sm font-semibold text-accent">{t("site.article.nextStep")}</h2>
        <p className="text-md font-semibold text-ink">
          <Link href={entry.href} className={CARD_LINK}>
            {t("calc.glossary.open")} {entry.linkLabel} →
          </Link>
        </p>
      </Card>
      {related.length > 0 ? (
        <section aria-labelledby="gloss-read-more" className="flex flex-col gap-3">
          <h2 id="gloss-read-more" className="text-lg font-semibold text-ink">{t("calc.glossary.readMore")}</h2>
          <ul className={`${LIST_STACK} list-none p-0`}>
            {related.map((r) => (
              <li key={r.href}>
                <ContentCard href={r.href} title={r.label} variant="row" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <nav aria-label={t("calc.glossary.seeAlso")} className="flex flex-wrap gap-x-6 gap-y-1">
        {prev ? (
          <Link href={pathOf(glossarySlug(prev.term))} className={linkClass} rel="prev">
            <span className="sr-only">{t("calc.glossary.prevTerm")}: </span>← {prev.term}
          </Link>
        ) : null}
        {next ? (
          <Link href={pathOf(glossarySlug(next.term))} className={linkClass} rel="next">
            <span className="sr-only">{t("calc.glossary.nextTerm")}: </span>{next.term} →
          </Link>
        ) : null}
        <Link href="/slownik" className={linkClass}>{t("calc.glossary.allTerms")}</Link>
      </nav>
      <p className="max-w-prose text-sm text-muted">{t("calc.glossary.disclaimer")}</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
