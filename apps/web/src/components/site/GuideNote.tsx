import type { ReactNode } from "react";

/** Informacja pod nagłówkiem poradnika lub planu (zastrzeżenie, uwaga) — jedno miejsce stylu zamiast kopii. */
export function GuideNote({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="max-w-prose rounded-control border border-line p-3 text-md text-ink">
      {children}
    </p>
  );
}
