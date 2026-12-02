"use client";

import { usePathname } from "next/navigation";
import { isContentPath, pageReportUrl } from "@/lib/feedback-links";
import { FixTextLink } from "./FixTextLink";

/**
 * Stopka każdej strony publicznej: „Popraw ten tekst” na stronach treści (poradniki, plany, słownik, blog, starty, katalog),
 * a na pozostałych „Zgłoś błąd na tej stronie”. Oba otwierają szablon zgłoszenia na GitHubie, bez danych użytkownika. Ukryte w druku.
 */
export function ContentFixLink({ label, reportLabel, newTab }: { label: string; reportLabel: string; newTab: string }) {
  const pathname = usePathname() ?? "/";
  if (isContentPath(pathname)) return <FixTextLink path={pathname} title={pathname} label={label} newTab={newTab} className="print:hidden" />;
  return (
    <a
      href={pageReportUrl(pathname, pathname)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink print:hidden"
    >
      {reportLabel}
      <span className="sr-only"> {newTab}</span>
    </a>
  );
}
