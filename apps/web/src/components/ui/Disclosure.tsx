import type { ReactNode } from "react";

/**
 * Styled `<details>`: the content stays in the DOM (and in the HTML for search engines) while collapsed.
 * The summary is at least 44 px tall and keeps the native keyboard and screen-reader behaviour.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  id,
}: {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  id?: string;
}) {
  return (
    <details id={id} open={defaultOpen} className="group rounded-card border border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-2 text-md font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="border-t border-line px-4 py-4 text-md text-ink">{children}</div>
    </details>
  );
}
