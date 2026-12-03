"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { RECENT_KEY, parseRecent, pushRecent } from "./recent";

export interface RecentItem {
  id: string;
  slug: string;
  name: string;
}

function read(known: ReadonlySet<string>): string[] {
  try {
    return parseRecent(window.localStorage.getItem(RECENT_KEY), known);
  } catch {
    return [];
  }
}

/** Remembers the calculator the user opened (this browser only). Renders nothing. */
export function RecordRecent({ id, known }: { id: string; known: readonly string[] }) {
  useEffect(() => {
    try {
      const set = new Set(known);
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(pushRecent(read(set), id, set)));
    } catch {
      /* storage unavailable (private mode): nothing to remember */
    }
  }, [id, known]);
  return null;
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(RECENT_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** "Recently used" row for the hub: appears after hydration, only when there is history. */
export function RecentCalcs({ items, basePath, title }: { items: readonly RecentItem[]; basePath: string; title: string }) {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const ids = parseRecent(raw, new Set(items.map((i) => i.id)));
  const shown = ids.flatMap((id) => items.filter((i) => i.id === id));
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="calc-recent" className="flex flex-col gap-2" data-search-hide>
      <h2 id="calc-recent" className="text-sm font-semibold text-muted">
        {title}
      </h2>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {shown.map((i) => (
          <li key={i.id} className="shrink-0">
            <Link href={`${basePath}/${i.slug}`} className="flex min-h-11 items-center rounded-pill border border-line bg-surface px-4 text-sm font-medium text-ink hover:border-accent">
              {i.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
