import type { ReactNode } from "react";
import { CARD_SURFACE } from "./Card";
import { Icon } from "./Icon";
import { SectionTitle } from "./SectionTitle";

type FoldCardProps = {
  /** Anchor of the card; a link to it (or to a field inside) opens it through `OpenOnHash`. */
  id?: string;
  title: string;
  /** One short value on the closed row ("66,4 kg · sen 7 h"), so nobody has to open the card just to read it. */
  summary?: ReactNode;
  /** For a screen that unmounts the card (e.g. while another day loads) and wants to keep it open. */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  className?: string;
  children: ReactNode;
};

/** A card folded to one row: name and value on the row, details inside. Native `<details>`, so keyboard and screen readers work as usual. */
export function FoldCard({ id, title, summary, open, onToggle, className, children }: FoldCardProps) {
  return (
    <details id={id} open={open} onToggle={onToggle ? (e) => onToggle(e.currentTarget.open) : undefined} className={["group/fold scroll-mt-20", CARD_SURFACE, className].filter(Boolean).join(" ")}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-card px-4 py-2 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <SectionTitle>{title}</SectionTitle>
          {summary ? <span className="text-sm text-muted">{summary}</span> : null}
        </span>
        <Icon name="chevronRight" size={18} className="shrink-0 text-muted transition-transform group-open/fold:rotate-90 print:hidden" />
      </summary>
      <div className="px-4 pt-1 pb-4 sm:px-5 sm:pb-5">{children}</div>
    </details>
  );
}
