"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { findTerms, glossarySlug, type GlossaryTerm } from "@wydolni/core/glossary";
import { OpenOnHash } from "@/components/ui/OpenOnHash";
import { SEARCH_INPUT_CLASS } from "@/components/ui/layout";
import { CARD_SURFACE } from "@/components/ui/Card";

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

const collator = new Intl.Collator("pl");
const letterId = (letter: string) => `litera-${letter === "0–9" ? "cyfry" : letter.toLowerCase()}`;

/** Groups terms by first letter (Polish collation; digits and symbols go to "0–9"), keeping the order inside a group. */
export function groupByLetter(terms: readonly GlossaryTerm[]): { letter: string; items: GlossaryTerm[] }[] {
  const map = new Map<string, GlossaryTerm[]>();
  for (const g of terms) {
    const first = g.term.trim().charAt(0).toLocaleUpperCase("pl");
    const letter = /\p{L}/u.test(first) ? first : "0–9";
    map.set(letter, [...(map.get(letter) ?? []), g]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === "0–9" ? -1 : b === "0–9" ? 1 : collator.compare(a, b)))
    .map(([letter, items]) => ({ letter, items: items.sort((x, y) => collator.compare(x.term, y.term)) }));
}

export interface LetterRange {
  /** "B" for one letter, "Ć–G" for a merged run. */
  label: string;
  groups: { letter: string; items: GlossaryTerm[] }[];
  count: number;
}

/** Merges neighbouring letters until a range holds at least `min` terms, so one-entry letters do not get a bar each. */
export function mergeSmallLetters(groups: { letter: string; items: GlossaryTerm[] }[], min = 8): LetterRange[] {
  const out: LetterRange[] = [];
  let cur: LetterRange["groups"] = [];
  let n = 0;
  const flush = () => {
    if (cur.length === 0) return;
    const first = cur[0].letter;
    const last = cur[cur.length - 1].letter;
    out.push({ label: first === last ? first : `${first}–${last}`, groups: cur, count: n });
    cur = [];
    n = 0;
  };
  for (const g of groups) {
    cur.push(g);
    n += g.items.length;
    if (n >= min) flush();
  }
  if (cur.length > 0) {
    // A short tail joins the previous range instead of standing alone.
    const prev = out.pop();
    if (prev && n < min) {
      cur = [...prev.groups, ...cur];
      n += prev.count;
    }
    flush();
  }
  return out;
}

/** Opens every collapsed group so the printout lists all terms; returns a function that restores the previous state. */
export function openAllForPrint(groups: Iterable<{ open: boolean }>): () => void {
  const closed = [...groups].filter((d) => !d.open);
  for (const d of closed) d.open = true;
  return () => {
    for (const d of closed) d.open = false;
  };
}

/**
 * Glossary with a filter box. Without JavaScript (and for crawlers) the full list is in the HTML;
 * with it, typing narrows the list by name or alias (diacritics and case ignored) and the count is announced.
 */
export function GlossaryList({ terms, labels }: { terms: readonly GlossaryTerm[]; labels: GlossaryListLabels }) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const shown = useMemo(() => findTerms(terms, query), [terms, query]);
  const groups = useMemo(() => groupByLetter(shown), [shown]);
  const ranges = useMemo(() => mergeSmallLetters(groups), [groups]);
  const filtering = query.trim() !== "";
  // Collapsed <details> do not print: open all groups for the print dialog and restore them afterwards.
  useEffect(() => {
    let restore: (() => void) | null = null;
    const before = () => {
      restore?.();
      restore = openAllForPrint(document.querySelectorAll<HTMLDetailsElement>("details[data-glossary-group]"));
    };
    const after = () => {
      restore?.();
      restore = null;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      after();
    };
  }, []);
  return (
    <>
      <OpenOnHash />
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
          className={SEARCH_INPUT_CLASS}
        />
        <p role="status" aria-live="polite" className={filtering ? "text-sm text-muted" : "sr-only"}>
          {filtering ? (shown.length === 0 ? labels.empty : countText(labels.count, shown.length)) : ""}
        </p>
      </div>
      {shown.length > 0 ? (
        <>
          <nav aria-label={labels.jump} className="print:hidden">
            <ul className="flex flex-wrap gap-1">
              {groups.map((grp) => (
                <li key={grp.letter}>
                  <a
                    href={`#${letterId(grp.letter)}`}
                    aria-label={`${grp.letter} (${grp.items.length})`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line px-2 text-md font-semibold text-accent hover:border-accent"
                  >
                    {grp.letter}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex flex-col gap-3">
            {ranges.map((range, i) => (
              <details
                key={range.label}
                id={letterId(range.groups[0].letter)}
                data-glossary-group=""
                open={filtering || i === 0}
                className={`${CARD_SURFACE} group max-w-prose scroll-mt-20`}
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-2 marker:hidden [&::-webkit-details-marker]:hidden">
                  <h2 className="flex items-baseline gap-3 text-lg font-semibold text-ink">
                    <span>{range.label}</span>
                    <span className="text-sm font-normal text-muted">{countText(labels.count, range.count)}</span>
                  </h2>
                  <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180">
                    ▾
                  </span>
                </summary>
                {range.groups.map((grp, gi) => (
                  <div key={grp.letter} id={gi === 0 ? undefined : letterId(grp.letter)} className="scroll-mt-20 border-t border-line">
                    {range.groups.length > 1 ? <h3 className="px-4 pt-3 text-md font-semibold text-muted">{grp.letter}</h3> : null}
                    <dl className="flex flex-col px-4">
                      {grp.items.map((g) => (
                        <div key={g.term} className="border-b border-line py-3 last:border-b-0">
                          <dt id={glossarySlug(g.term)} className="scroll-mt-20 text-lg font-semibold text-ink">
                            <Link href={`/slownik/${glossarySlug(g.term)}`} className="inline-flex min-h-11 items-center text-ink underline decoration-line underline-offset-4 hover:text-accent">
                              {g.term}
                              <span className="sr-only"> — {labels.openTerm}</span>
                            </Link>
                          </dt>
                          <dd className="text-md text-ink">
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
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </details>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
