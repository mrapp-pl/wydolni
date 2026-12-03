"use client";

import { useMemo, useSyncExternalStore } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Disclosure } from "@/components/ui/Disclosure";

type Item = { id: string; label: string };

/** Minimum number of H2 headings before an outline is worth showing (UX direction §5.2). */
export const OUTLINE_MIN = 3;

/**
 * In-page outline built from the H2 headings of `#article-body` on mount (progressive enhancement: the article
 * reads fine without it). Headings without an id get a stable one. Phone: collapsed disclosure; from `wide`: a
 * sticky aside next to the text. Both copies are the same list; the hidden one is `display: none`.
 */
const subscribe = () => () => {};
const serverSnapshot = () => "[]";

/** Reads the H2 headings from the DOM; the snapshot is a string so React compares it by value. Ids are assigned idempotently. */
function readHeadings(): string {
  const heads = Array.from(document.querySelectorAll<HTMLElement>("#article-body h2"));
  const found: Item[] = heads.map((h, i) => {
    if (!h.id) h.id = `sekcja-${i + 1}`;
    h.classList.add("scroll-mt-20");
    return { id: h.id, label: h.textContent?.trim() ?? "" };
  });
  return JSON.stringify(found.filter((x) => x.label));
}

function useOutline(): Item[] {
  const raw = useSyncExternalStore(subscribe, readHeadings, serverSnapshot);
  return useMemo(() => {
    const items = JSON.parse(raw) as Item[];
    return items.length >= OUTLINE_MIN ? items : [];
  }, [raw]);
}

function List({ items }: { items: Item[] }) {
  return (
    <ol className="flex list-none flex-col p-0 text-md">
      {items.map((it) => (
        <li key={it.id}>
          <a href={`#${it.id}`} className="flex min-h-9 items-center text-ink underline-offset-2 hover:underline pointer-coarse:min-h-11">
            {it.label}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Phone: collapsed disclosure inside the reading column (hidden from `wide`). */
export function OutlineDisclosure() {
  const items = useOutline();
  if (items.length === 0) return null;
  return (
    <div className="wide:hidden">
      <Disclosure summary={t("site.article.outline")}>
        <List items={items} />
      </Disclosure>
    </div>
  );
}

/** From `wide`: sticky aside next to the text (hidden on phone). */
export function OutlineAside() {
  const items = useOutline();
  if (items.length === 0) return null;
  return (
    <nav aria-label={t("site.article.outline")} className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col gap-2 overflow-y-auto">
      <p className="text-sm font-semibold text-muted">{t("site.article.outline")}</p>
      <List items={items} />
    </nav>
  );
}
