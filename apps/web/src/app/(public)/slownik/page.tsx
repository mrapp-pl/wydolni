import type { Metadata } from "next";
import Link from "next/link";
import { GLOSSARY, glossarySlug } from "@wydolni/core/glossary";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { GLOSSARY_SUGGEST_URL } from "@/lib/feedback-links";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";

const PATH = "/slownik";
const TITLE = t("calc.glossary.title");
const DESCRIPTION = t("calc.glossary.description");

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export default function GlossaryPage() {
  const graph = [
    {
      "@type": "DefinedTermSet",
      name: t("calc.glossary.name"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      hasDefinedTerm: GLOSSARY.map((g) => ({
        "@type": "DefinedTerm",
        name: g.term,
        description: g.definition,
        url: absoluteUrl(`${PATH}/${glossarySlug(g.term)}`),
        inDefinedTermSet: absoluteUrl(PATH),
      })),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.glossary.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={t("calc.glossary.name")} lead={t("calc.glossary.lead")} />
      <FreeNote />
      <nav aria-label={t("calc.glossary.jump")}>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {GLOSSARY.map((g) => (
            <li key={g.term}>
              <a href={`#${glossarySlug(g.term)}`} className="inline-flex min-h-11 items-center text-md text-accent underline">
                {g.term}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <dl className="flex max-w-prose flex-col gap-3">
        {GLOSSARY.map((g) => (
          <Card as="div" key={g.term}>
            <dt id={glossarySlug(g.term)} className="scroll-mt-20 text-lg font-semibold text-ink">
              <Link href={`/slownik/${glossarySlug(g.term)}`} className="inline-flex min-h-11 items-center text-ink underline decoration-line underline-offset-4 hover:text-accent">
                {g.term}
                <span className="sr-only"> — {t("calc.glossary.openTerm")}</span>
              </Link>
            </dt>
            <dd className="mt-1 text-md text-ink">
              <p>{g.definition}</p>
              <Link href={g.href} className="mt-1 inline-flex min-h-11 items-center font-semibold text-accent underline">
                {t("calc.glossary.open")} {g.linkLabel}
              </Link>
            </dd>
          </Card>
        ))}
      </dl>
      <section aria-labelledby="glossary-suggest" className="flex max-w-prose flex-col gap-1 print:hidden">
        <h2 id="glossary-suggest" className="text-md font-semibold text-ink">{t("calc.glossary.suggestTitle")}</h2>
        <p className="text-sm text-muted">{t("calc.glossary.suggestLead")}</p>
        <ExternalLink href={GLOSSARY_SUGGEST_URL} className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline">
          {t("calc.glossary.suggestLink")}
        </ExternalLink>
      </section>
      <p className="max-w-prose text-sm text-muted">{t("calc.glossary.disclaimer")}</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
