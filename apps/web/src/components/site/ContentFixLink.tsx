"use client";

import { usePathname } from "next/navigation";
import { editOnGithubUrl } from "@/lib/content-source";
import { isContentPath, pageReportUrl } from "@/lib/feedback-links";
import { FixTextLink } from "./FixTextLink";

/**
 * Stopka każdej strony publicznej: „Popraw ten tekst” na stronach treści (poradniki, plany, słownik, blog, starty, katalog),
 * a na pozostałych „Zgłoś błąd na tej stronie”. Oba otwierają szablon zgłoszenia na GitHubie, bez danych użytkownika. Ukryte w druku.
 */
export function ContentFixLink({ label, reportLabel, newTab, editLabel }: { label: string; reportLabel: string; newTab: string; editLabel?: string }) {
  const pathname = usePathname() ?? "/";
  const editUrl = editLabel ? editOnGithubUrl(pathname) : null;
  if (isContentPath(pathname)) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 print:hidden">
        <FixTextLink path={pathname} title={pathname} label={label} newTab={newTab} className="print:hidden" />
        {editUrl ? (
          <a href={editUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink hover:underline print:hidden">
            {editLabel}
            <span className="sr-only"> {newTab}</span>
          </a>
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 print:hidden">
      <a
        href={pageReportUrl(pathname, pathname)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink hover:underline print:hidden"
      >
        {reportLabel}
        <span className="sr-only"> {newTab}</span>
      </a>
      {editUrl ? (
        <a href={editUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink hover:underline print:hidden">
          {editLabel}
          <span className="sr-only"> {newTab}</span>
        </a>
      ) : null}
    </div>
  );
}
