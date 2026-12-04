import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * Row card that is one link: title on the left, chevron on the right (whole row is the tap target, ≥ 44 px).
 * The single shape for "pick one of many" lists such as the calculator groups.
 */
export function ListLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={[
        "group flex h-full min-h-11 items-center justify-between gap-2 rounded-card border border-line bg-surface px-4 py-3 hover:border-muted pointer-coarse:active:bg-lane",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="text-md font-semibold text-ink">{children}</span>
      <Icon name="chevronRight" size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );
}
