"use client";

import { filterBySearch } from "@wydolni/core/list-filter";
import { useId, useState, useSyncExternalStore } from "react";

/**
 * In-page filter. Progressive enhancement: the server renders nothing (the full list stays visible); after hydration
 * the field appears and hides non-matching items inside `#containerId`. Items opt in with `data-search-text`
 * (the text to match). `countTemplate` contains `{count}` and is announced politely after each change.
 */
export function SearchField({
  label,
  containerId,
  countTemplate,
  emptyText,
}: {
  label: string;
  containerId: string;
  countTemplate: string;
  emptyText: string;
}) {
  const inputId = useId();
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [query, setQuery] = useState("");
  const [count, setCount] = useState<number | null>(null);

  const apply = (value: string) => {
    setQuery(value);
    const container = document.getElementById(containerId);
    if (!container) return;
    let visible = 0;
    for (const el of container.querySelectorAll<HTMLElement>("[data-search-text]")) {
      const match = filterBySearch([{ name: el.dataset.searchText ?? "", description: "" }], value).length > 0;
      el.hidden = !match;
      if (match) visible += 1;
    }
    setCount(value.trim() === "" ? null : visible);
  };

  if (!ready) return null;
  return (
    <div role="search" className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <input
        id={inputId}
        type="search"
        enterKeyHint="search"
        value={query}
        onChange={(e) => apply(e.target.value)}
        autoComplete="off"
        className="min-h-11 rounded-control border border-line-strong bg-surface px-3 text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0"
      />
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted">
        {count === null ? "" : count === 0 ? emptyText : countTemplate.replace("{count}", String(count))}
      </p>
    </div>
  );
}
