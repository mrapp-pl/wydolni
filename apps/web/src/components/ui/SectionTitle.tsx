import type { ReactNode } from "react";

type SectionTitleProps = {
  children: ReactNode;
  /** Id of the `h2`, for `aria-labelledby` on the card or region it names. */
  id?: string;
  /** Right-hand control or badge; wraps below the title on a narrow screen. */
  action?: ReactNode;
  /** One muted line under the title (what the block shows). */
  note?: ReactNode;
  /** `md` — heading of a card in a stack (default); `lg` — heading of a page block or a card that opens a screen section. */
  size?: "md" | "lg";
  /** The heading can take focus from script (`tabIndex={-1}`): target of an in-page jump link, so keyboard and
   * screen-reader users land on it, not only the scroll position. */
  focusable?: boolean;
};

const SIZES = { md: "text-md font-semibold text-ink", lg: "text-lg font-semibold text-ink" } as const;

/**
 * The one heading of a card or page block (an `h2`; the screen header owns the `h1`). Replaces the page-local copies
 * and hand-written `<h2 className="text-lg font-semibold text-ink">` — the guard in `card-surface-guard.test.ts` keeps it that way.
 */
export function SectionTitle({ children, id, action, note, size = "md", focusable = false }: SectionTitleProps) {
  const heading = (
    <h2 id={id} tabIndex={focusable ? -1 : undefined} className={`${SIZES[size]}${focusable ? " scroll-mt-4" : ""}`}>
      {children}
    </h2>
  );
  const titleBlock = note ? (
    <div className="flex min-w-0 flex-col gap-1">
      {heading}
      <p className="text-sm text-muted">{note}</p>
    </div>
  ) : (
    heading
  );
  if (!action) return titleBlock;
  return <div className="flex flex-wrap items-center justify-between gap-2">{titleBlock}{action}</div>;
}
