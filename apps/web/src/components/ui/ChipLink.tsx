import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Pill link for short "jump to" rows (recent and favourite calculators): one line, ≥ 44 px tall.
 * Optional leading icon (decorative). One shape instead of a copy in every row.
 */
export function ChipLink({ href, icon, children }: { href: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-2 rounded-pill border border-line bg-surface px-4 text-sm font-medium text-ink hover:border-accent pointer-coarse:active:bg-lane"
    >
      {icon}
      {children}
    </Link>
  );
}
