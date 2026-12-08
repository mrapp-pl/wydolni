import Link from "next/link";
import type { ReactNode } from "react";

export interface QuickLogAction {
  key: string;
  label: string;
  icon: ReactNode;
  href: string;
}

/**
 * One row of frequent logging actions (photo · recent · water · weight · how I feel) — each a 44 px link with icon and word.
 * Scrolls sideways at 390 px instead of wrapping into a wall; never holds the screen's primary button (it is secondary).
 */
export function QuickLogRow({ actions, ariaLabel }: { actions: readonly QuickLogAction[]; ariaLabel: string }) {
  return (
    <nav aria-label={ariaLabel}>
      {/* The right-edge fade (phone only) hints that the row scrolls sideways; the padding keeps the last chip readable at the end. */}
      <ul className="-mx-4 flex gap-2 overflow-x-auto pr-10 pl-4 pb-1 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:[mask-image:none]">
        {actions.map((a) => (
          <li key={a.key} className="shrink-0">
            <Link
              href={a.href}
              className="flex min-h-11 items-center gap-2 rounded-pill bg-lane px-4 text-sm font-semibold text-ink transition-colors hover:bg-line"
            >
              <span aria-hidden="true" className="flex size-5 items-center justify-center">
                {a.icon}
              </span>
              {a.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
