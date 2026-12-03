"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Disclosure } from "@/components/ui/Disclosure";
import { Icon } from "@/components/ui/Icon";
import { ideaUrlForPhrase } from "@/lib/feedback-links";
import { filterBySearch } from "./filter";

export interface CalcSearchItem {
  id: string;
  slug: string;
  group: string;
  name: string;
  description: string;
}

export interface CalcSearchLabels {
  label: string;
  placeholder: string;
  empty: string;
  report: string;
  reportTitle: string; // „{phrase}” zastępowane szukaną frazą
  reportProblem: string; // j.w.
  count: string; // „{n}” zastępowane liczbą wyników
  groups: Record<string, string>;
}

/**
 * Lista kalkulatorów z wyszukiwarką. Bez JS (i w HTML dla robotów) renderuje pełną listę w grupach;
 * z JS filtruje po nazwie i opisie, a liczbę wyników ogłasza przez aria-live.
 */
export function CalcSearch({
  items,
  basePath,
  labels,
  beforeList,
  collapsible = false,
  openFirst = true,
  preview,
  showAllLabel = "",
  idPrefix = "",
}: {
  items: CalcSearchItem[];
  basePath: string;
  labels: CalcSearchLabels;
  /** Shown between the search field and the list while not searching (e.g. "start from a goal" cards). */
  beforeList?: ReactNode;
  /** Groups become disclosures (first one open, the rest collapsed until the user searches); all links stay in the HTML. */
  collapsible?: boolean;
  /** With `collapsible`: keep the first group open until the user searches (default). Hubs with goal tiles collapse all. */
  openFirst?: boolean;
  /** Show only the first N entries of a group; the rest sit in a nested "show all" disclosure (still in the DOM). */
  preview?: number;
  /** Label of the nested disclosure; `{n}` is replaced with the group size. */
  showAllLabel?: string;
  /** Prefix for group ids (`<prefix><group>`), so tiles can link to `#<prefix><group>`. */
  idPrefix?: string;
}) {
  const [query, setQuery] = useState("");
  useEffect(() => {
    // A tile links to a closed group (`#goal-x`): open it, then scroll to it.
    const openFromHash = () => {
      const el = idPrefix && window.location.hash ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null;
      if (el instanceof HTMLDetailsElement && el.id.startsWith(idPrefix)) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    };
    // In-app navigation (Next `<Link href="#…">`) uses pushState and fires no `hashchange`, so also react to the click.
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>(`a[href^="#${idPrefix}"]`) : null;
      const el = a ? document.getElementById(decodeURIComponent((a.getAttribute("href") ?? "").slice(1))) : null;
      if (el instanceof HTMLDetailsElement) el.open = true;
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    if (idPrefix) document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", openFromHash);
      document.removeEventListener("click", onClick);
    };
  }, [idPrefix]);
  const inputId = useId();
  const shown = filterBySearch(items, query);
  const groups = Object.keys(labels.groups);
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
          onChange={(e) => setQuery(e.target.value)}
          placeholder={labels.placeholder}
          autoComplete="off"
          className="min-h-11 w-full rounded-card border border-line-strong bg-surface px-3 text-md text-ink placeholder:text-muted"
        />
      </div>
      <p role="status" aria-live="polite" className={searching ? "text-sm text-muted" : "sr-only"}>
        {searching ? labels.count.replace("{n}", String(shown.length)) : ""}
      </p>
      {searching ? null : beforeList}
      {shown.length === 0 ? (
        <p className="text-md text-ink">
          {labels.empty}{" "}
          <a href={ideaUrlForPhrase(query, { title: labels.reportTitle, problem: labels.reportProblem })} className="font-semibold text-accent underline underline-offset-2">
            {labels.report}
          </a>
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((group, index) => {
            const inGroup = shown.filter((i) => i.group === group);
            if (inGroup.length === 0) return null;
            return (
              <GroupBlock key={group} id={idPrefix ? `${idPrefix}${group}` : undefined} title={labels.groups[group] ?? group} count={inGroup.length} collapsible={collapsible} open={searching || (openFirst && index === 0)}>
                <EntryList entries={inGroup.slice(0, searching || !preview ? inGroup.length : preview)} basePath={basePath} />
                {!searching && preview && inGroup.length > preview ? (
                  <div className="mt-3">
                    <Disclosure summary={showAllLabel.replace("{n}", String(inGroup.length))}>
                      <EntryList entries={inGroup.slice(preview)} basePath={basePath} />
                    </Disclosure>
                  </div>
                ) : null}
              </GroupBlock>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EntryList({ entries, basePath }: { entries: CalcSearchItem[]; basePath: string }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 wide:grid-cols-3">
      {entries.map((entry) => (
        <li key={entry.id}>
          <Link
            href={`${basePath}/${entry.slug}`}
            className="group flex h-full min-h-11 items-center justify-between gap-2 rounded-card border border-line bg-surface px-4 py-3 hover:border-muted"
          >
            <span className="text-md font-semibold text-ink">{entry.name}</span>
            <Icon name="chevronRight" size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function GroupBlock({ id, title, count, collapsible, open, children }: { id?: string; title: string; count: number; collapsible: boolean; open: boolean; children: ReactNode }) {
  if (!collapsible) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="text-md font-semibold text-ink">{title}</h2>
        {children}
      </section>
    );
  }
  return (
    <section>
      <Disclosure
        key={open ? "open" : "closed"}
        id={id}
        defaultOpen={open}
        summary={
          <h2 className="inline text-md font-semibold text-ink">
            {title} <span className="font-normal text-muted">({count})</span>
          </h2>
        }
      >
        {children}
      </Disclosure>
    </section>
  );
}
