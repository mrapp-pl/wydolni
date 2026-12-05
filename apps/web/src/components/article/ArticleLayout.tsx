import Link from "next/link";
import type { ReactNode } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import type { RelatedRef } from "@wydolni/core/related-content";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedLinks } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { Breadcrumbs, type Crumb } from "@/components/ui/Breadcrumbs";
import { ContentCard } from "@/components/ui/ContentCard";
import { Disclosure } from "@/components/ui/Disclosure";
import { H2_CLASS, LIST_STACK, PAGE_STACK } from "@/components/ui/layout";
import { PageHeader } from "@/components/ui/PageHeader";
import { InShort } from "./InShort";
import { NextStepCard } from "./NextStepCard";
import { OutlineAside, OutlineDisclosure } from "./Outline";

export type ArticleLink = { href: string; label: string };
export type ArticleFaq = { q: string; a: string };

/** Visible and structured (JSON-LD) trail: `Wydolni › Poradniki › <title>`. Pass the same array to `breadcrumbJsonLd`. */
export function articleCrumbs(
  title: string,
  path: string,
  hub: { name: string; path: string } = { name: t("site.article.hub"), path: "/poradniki" },
): Crumb[] {
  return [
    { name: t("site.article.home"), path: "/" },
    hub,
    { name: title, path },
  ];
}

type ArticleLayoutProps = {
  title: string;
  path: string;
  /** One-sentence summary shown in the "W skrócie" box (the page's existing lead — no new copy). */
  lead: string;
  /** Last content change (`MODIFIED` of the page, YYYY-MM-DD). */
  modified: string;
  disclaimer?: string;
  /** Article sections. H2 headings inside feed the in-page outline (shown from 3 headings). */
  children: ReactNode;
  /**
   * Tool and guide links the page used to list flat. The first one becomes the single "next step" card,
   * the rest stay reachable under a disclosure — nothing is dropped.
   */
  links: readonly ArticleLink[];
  /** Related guides and glossary terms (max 3 cards); links already in `links` are skipped. */
  related?: readonly RelatedRef[];
  faq?: { title: string; items: readonly ArticleFaq[] };
  /** Hub in the breadcrumb (default: Poradniki). Pass the same value to `articleCrumbs` for JSON-LD. */
  hub?: { name: string; path: string };
};

/** Article template (UX direction §5.2): breadcrumb → title → meta → "in short" → body → FAQ → next step → related. */
export function ArticleLayout({ title, path, lead, modified, disclaimer, children, links, related = [], faq, hub }: ArticleLayoutProps) {
  const [next, ...rest] = links;
  const relatedCards = relatedLinks(related, links.map((l) => l.href));
  return (
    <div className="wide:grid wide:grid-cols-[minmax(0,1fr)_14rem] wide:items-start wide:gap-8">
      <div className={`${PAGE_STACK} min-w-0`}>
        <Breadcrumbs crumbs={articleCrumbs(title, path, hub)} label={t("site.article.crumbsLabel")} />
        <PageHeader title={title} />
        <UpdatedOn date={modified} />
        <InShort>{lead}</InShort>
        <FreeNote />
        {disclaimer ? <GuideNote>{disclaimer}</GuideNote> : null}
        <OutlineDisclosure label={t("site.article.outline")} />
        <div id="article-body" className={PAGE_STACK}>
          {children}
        </div>
        {faq && faq.items.length > 0 ? (
          <section className="flex max-w-prose flex-col gap-3">
            <h2 className={H2_CLASS}>{faq.title}</h2>
            {faq.items.map((f) => (
              <Disclosure key={f.q} summary={f.q}>
                {f.a}
              </Disclosure>
            ))}
          </section>
        ) : null}
        {next ? <NextStepCard href={next.href} label={next.label} /> : null}
        {relatedCards.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className={H2_CLASS}>{tc("calc.related.title")}</h2>
            <ul className={`${LIST_STACK} list-none p-0`}>
              {relatedCards.map((r) => (
                <li key={r.href}>
                  <ContentCard href={r.href} title={r.label} variant="row" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {rest.length > 0 ? (
          <div className="max-w-prose">
            <Disclosure summary={t("site.article.more")}>
              <ul className="flex list-none flex-col p-0">
                {rest.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </Disclosure>
          </div>
        ) : null}
      </div>
      <aside className="hidden wide:block">
        <OutlineAside label={t("site.article.outline")} />
      </aside>
    </div>
  );
}
