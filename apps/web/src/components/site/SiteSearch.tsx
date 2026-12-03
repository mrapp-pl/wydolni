"use client";

import Link from "next/link";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { SEARCH_MAX_RESULTS, searchEntries, type SearchEntry, type SearchKind } from "@wydolni/core/site-search";
import { Card } from "@/components/ui/Card";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";

type PluralForms = { one: string; few: string; many: string; other: string };

/** Texts come from the server page: importing the translator here would add the whole message catalogue to the bundle. */
export interface SiteSearchLabels {
  label: string;
  empty: string;
  truncated: string;
  /** Plural forms with a `{count}` placeholder. */
  count: PluralForms;
  kinds: Record<SearchKind, string>;
}

const pluralRules = new Intl.PluralRules("pl");
const countText = (forms: PluralForms, n: number) => forms[pluralRules.select(n) as keyof PluralForms].replace("{count}", String(n));

const subscribeNever = () => () => {};
const readInitialQuery = () => (new URLSearchParams(window.location.search).get("q") ?? "").slice(0, 100);

/**
 * Static site search over entries built at render time. No network calls; the first query can come from `?q=`
 * (the plain form on the 404 page submits there). The result count is announced through a polite live region.
 */
export function SiteSearch({ entries, labels }: { entries: readonly SearchEntry[]; labels: SiteSearchLabels }) {
  // `typed` overrides the initial `?q=` value as soon as the visitor edits the field.
  const [typed, setTyped] = useState<string | null>(null);
  const initial = useSyncExternalStore(subscribeNever, readInitialQuery, () => "");
  const query = typed ?? initial;
  const setQuery = setTyped;
  const inputId = useId();
  const results = useMemo(() => searchEntries(entries, query), [entries, query]);
  const searching = query.trim() !== "";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {labels.label}
        </label>
        <input
          id={inputId}
          type="search"
          enterKeyHint="search"
          value={query}
          maxLength={100}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          className="min-h-11 w-full rounded-card border border-line-strong bg-surface px-3 text-md text-ink"
        />
      </div>
      <p role="status" aria-live="polite" className={searching ? "text-sm text-muted" : "sr-only"}>
        {searching ? (results.length === 0 ? labels.empty : countText(labels.count, results.length)) : ""}
      </p>
      {results.length > 0 ? (
        <ul className="flex max-w-prose flex-col gap-3">
          {results.map((r) => (
            <li key={`${r.kind}:${r.href}`}>
              <Card as="div" className={CARD_LINKED}>
                <p className="text-xs font-medium text-muted">{labels.kinds[r.kind]}</p>
                <h2 className="text-lg font-semibold text-ink">
                  <Link href={r.href} className={CARD_LINK}>
                    {r.title}
                  </Link>
                </h2>
                {r.description ? <p className="mt-1 text-md text-ink">{r.description}</p> : null}
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
      {results.length >= SEARCH_MAX_RESULTS ? <p className="text-sm text-muted">{labels.truncated}</p> : null}
    </div>
  );
}
