"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { findTerms, glossarySlug, type GlossaryTerm } from "@wydolni/core/glossary";
import { Card } from "@/components/ui/Card";

type PluralForms = { one: string; few: string; many: string; other: string };

/** Texts come from the server page: importing the translator here would add the whole message catalogue to the bundle. */
export interface GlossaryListLabels {
  filter: string;
  empty: string;
  jump: string;
  open: string;
  /** Screen-reader suffix of the link to the term's own page. */
  openTerm: string;
  alsoKnownAs: string;
  /** Plural forms with a `{count}` placeholder. */
  count: PluralForms;
}

const pluralRules = new Intl.PluralRules("pl");
const countText = (forms: PluralForms, n: number) => forms[pluralRules.select(n) as keyof PluralForms].replace("{count}", String(n));

/**
 * Glossary with a filter box. Without JavaScript (and for crawlers) the full list is in the HTML;
 * with it, typing narrows the list by name or alias (diacritics and case ignored) and the count is announced.
 */
export function GlossaryList({ terms, labels }: { terms: readonly GlossaryTerm[]; labels: GlossaryListLabels }) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const shown = useMemo(() => findTerms(terms, query), [terms, query]);
  const filtering = query.trim() !== "";
  return (
    <>
      <div className="flex max-w-prose flex-col gap-1.5 print:hidden">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {labels.filter}
        </label>
        <input
          id={inputId}
          type="search"
          enterKeyHint="search"
          value={query}
          maxLength={60}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          className="min-h-11 w-full rounded-card border border-line-strong bg-surface px-3 text-md text-ink"
        />
        <p role="status" aria-live="polite" className={filtering ? "text-sm text-muted" : "sr-only"}>
          {filtering ? (shown.length === 0 ? labels.empty : countText(labels.count, shown.length)) : ""}
        </p>
      </div>
      {shown.length > 0 ? (
        <>
          <nav aria-label={labels.jump}>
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
                  <Link href={`/slownik/${glossarySlug(g.term)}`} className="inline-flex min-h-11 items-center text-ink underline decoration-line underline-offset-4 hover:text-accent">
                    {g.term}
                    <span className="sr-only"> — {labels.openTerm}</span>
                  </Link>
                </dt>
                <dd className="mt-1 text-md text-ink">
                  {g.aliases && g.aliases.length > 0 ? (
                    <p className="text-sm text-muted">
                      {labels.alsoKnownAs} {g.aliases.join(", ")}
                    </p>
                  ) : null}
                  <p>{g.definition}</p>
                  <Link href={g.href} className="mt-1 inline-flex min-h-11 items-center font-semibold text-accent underline">
                    {labels.open} {g.linkLabel}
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
