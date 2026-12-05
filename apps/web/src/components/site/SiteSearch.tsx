"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import { SEARCH_MAX_RESULTS, searchEntries, type SearchEntry, type SearchKind } from "@wydolni/core/site-search";
import { ideaUrlForPhrase } from "@/lib/feedback-links";
import { Card } from "@/components/ui/Card";
import { SEARCH_INPUT_CLASS } from "@/components/ui/layout";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";

type PluralForms = { one: string; few: string; many: string; other: string };

/** Texts come from the server page: importing the translator here would add the whole message catalogue to the bundle. */
export interface SiteSearchLabels {
  label: string;
  empty: string;
  popular: string;
  truncated: string;
  /** Link text, prefilled issue title and body (`{phrase}` is replaced with the query) shown when nothing was found. */
  report: string;
  reportTitle: string;
  reportProblem: string;
  /** Screen-reader hint that the link opens in a new tab (passed in: the translator must stay out of this bundle). */
  newTab: string;
  /** Plural forms with a `{count}` placeholder. */
  count: PluralForms;
  kinds: Record<SearchKind, string>;
}

const pluralRules = new Intl.PluralRules("pl");
const countText = (forms: PluralForms, n: number) => forms[pluralRules.select(n) as keyof PluralForms].replace("{count}", String(n));

/** Pause in typing before the result count is announced to assistive technology. */
export const ANNOUNCE_DELAY_MS = 500;

const subscribeNever = () => () => {};
const readInitialQuery = () => (new URLSearchParams(window.location.search).get("q") ?? "").slice(0, 100);

/**
 * Static site search over entries built at render time. No network calls; the first query can come from `?q=`
 * (the plain form on the 404 page submits there). The result count is announced through a polite live region, debounced while typing.
 */
export function SiteSearch({ entries, labels, popular = [] }: { entries: readonly SearchEntry[]; labels: SiteSearchLabels; popular?: readonly SearchEntry[] }) {
  // `typed` overrides the initial `?q=` value as soon as the visitor edits the field.
  const [typed, setTyped] = useState<string | null>(null);
  const initial = useSyncExternalStore(subscribeNever, readInitialQuery, () => "");
  const query = typed ?? initial;
  const setQuery = setTyped;
  const inputId = useId();
  const results = useMemo(() => searchEntries(entries, query), [entries, query]);
  const searching = query.trim() !== "";
  const message = searching ? (results.length === 0 ? labels.empty : countText(labels.count, results.length)) : "";

  // The visible count updates on every keystroke; the live region only follows after a pause in typing,
  // so screen-reader users do not hear a queue of announcements while they type.
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setAnnounced(message), ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [message]);

  // Keep `?q=` in the address bar in sync (replaceState: no extra history entries), debounced while typing.
  useEffect(() => {
    if (typed === null) return;
    const id = window.setTimeout(() => {
      const url = new URL(window.location.href);
      const q = typed.trim();
      if (q) url.searchParams.set("q", q);
      else url.searchParams.delete("q");
      window.history.replaceState(window.history.state, "", url);
    }, 300);
    return () => window.clearTimeout(id);
  }, [typed]);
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
          className={SEARCH_INPUT_CLASS}
        />
      </div>
      <p aria-hidden="true" className={searching ? "text-sm text-muted" : "sr-only"}>
        {message}
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {announced}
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
      {searching && results.length === 0 ? (
        <p className="max-w-prose text-md text-ink">
          <a
            href={ideaUrlForPhrase(query, { title: labels.reportTitle, problem: labels.reportProblem })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
          >
            {labels.report}
            <span className="sr-only"> {labels.newTab}</span>
          </a>
        </p>
      ) : null}
      {results.length === 0 && popular.length > 0 ? (
        <section aria-labelledby={`${inputId}-popular`} className="max-w-prose">
          <h2 id={`${inputId}-popular`} className="text-lg font-semibold text-ink">
            {labels.popular}
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {popular.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="inline-flex min-h-11 items-center text-md text-accent underline">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {results.length >= SEARCH_MAX_RESULTS ? <p className="text-sm text-muted">{labels.truncated}</p> : null}
    </div>
  );
}
