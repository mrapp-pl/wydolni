"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { findTerms, glossarySlug, type GlossaryTerm } from "@wydolni/core/glossary";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";

/**
 * Glossary with a filter box. Without JavaScript (and for crawlers) the full list is in the HTML;
 * with it, typing narrows the list by name or alias (diacritics and case ignored) and the count is announced.
 */
export function GlossaryList({ terms }: { terms: readonly GlossaryTerm[] }) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const shown = useMemo(() => findTerms(terms, query), [terms, query]);
  const filtering = query.trim() !== "";
  return (
    <>
      <div className="flex max-w-prose flex-col gap-1.5 print:hidden">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {t("calc.glossary.filterLabel")}
        </label>
        <input
          id={inputId}
          type="search"
          value={query}
          maxLength={60}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          className="min-h-11 w-full rounded-card border border-line-strong bg-surface px-3 text-md text-ink"
        />
        <p role="status" aria-live="polite" className={filtering ? "text-sm text-muted" : "sr-only"}>
          {filtering ? (shown.length === 0 ? t("calc.glossary.filterEmpty") : tp("calc.glossary.filterCount", shown.length)) : ""}
        </p>
      </div>
      {shown.length > 0 ? (
        <>
          <nav aria-label={t("calc.glossary.jump")}>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {shown.map((g) => (
                <li key={g.term}>
                  <a href={`#${glossarySlug(g.term)}`} className="inline-flex min-h-11 items-center text-md text-accent underline">
                    {g.term}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <dl className="flex max-w-prose flex-col gap-3">
            {shown.map((g) => (
              <Card as="div" key={g.term}>
                <dt id={glossarySlug(g.term)} className="scroll-mt-20 text-lg font-semibold text-ink">
                  {g.term}
                </dt>
                <dd className="mt-1 text-md text-ink">
                  {g.aliases && g.aliases.length > 0 ? (
                    <p className="text-sm text-muted">
                      {t("calc.glossary.alsoKnownAs")} {g.aliases.join(", ")}
                    </p>
                  ) : null}
                  <p>{g.definition}</p>
                  <Link href={g.href} className="mt-1 inline-flex min-h-11 items-center font-semibold text-accent underline">
                    {t("calc.glossary.open")} {g.linkLabel}
                  </Link>
                </dd>
              </Card>
            ))}
          </dl>
        </>
      ) : null}
    </>
  );
}
