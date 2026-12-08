import { t } from "@wydolni/ui-tokens/i18n";
import { CARD_SURFACE } from "./Card";

const PULSE = "animate-pulse motion-reduce:animate-none";

/** One decorative placeholder block (fixed size, so nothing jumps when the real content arrives). */
export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-control bg-line ${PULSE} ${className}`.trim()} />;
}

/** A card-shaped placeholder; `rows` adds list-row bars inside it. */
export function SkeletonCard({ rows = 0, className = "h-40" }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`${CARD_SURFACE} flex flex-col gap-3 p-4 ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`h-4 rounded-control bg-line ${PULSE} ${i % 2 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

export type PanelSkeletonVariant = "cards" | "list" | "calendar" | "form";

/**
 * Loading shell for a panel screen: title bar + a layout that matches the screen kind.
 * `bare` drops the title bar for screens that already render their own title.
 * One live region (`role="status"`) with a single screen-reader label; the blocks are decorative.
 */
export function PanelSkeleton({ variant = "cards", bare = false }: { variant?: PanelSkeletonVariant; bare?: boolean }) {
  return (
    <div aria-busy="true" role="status" className="flex flex-col gap-4" data-skeleton={variant}>
      <span className="sr-only">{t("common.loading")}</span>
      {bare ? null : <SkeletonBlock className="h-8 w-48" />}
      {variant === "cards" && (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      )}
      {variant === "list" && (
        <>
          <SkeletonBlock className="h-11 w-full rounded-pill" />
          <SkeletonCard rows={5} className="h-auto" />
        </>
      )}
      {variant === "calendar" && (
        <>
          <div aria-hidden="true" className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 14 }, (_, i) => (
              <SkeletonBlock key={i} className="h-14" />
            ))}
          </div>
          <SkeletonCard rows={3} className="h-auto" />
        </>
      )}
      {variant === "form" && (
        <>
          <SkeletonCard rows={4} className="h-auto" />
          <SkeletonBlock className="h-10 w-32 rounded-pill" />
        </>
      )}
    </div>
  );
}
