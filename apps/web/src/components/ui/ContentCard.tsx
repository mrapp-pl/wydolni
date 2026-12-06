import Link from "next/link";
import type { ReactNode } from "react";
import { nbspPl } from "@wydolni/core/text";
import { Card } from "./Card";
import { CARD_LINK, CARD_LINKED } from "./card-link";

type ContentCardProps = {
  href: string;
  title: string;
  /** One short sentence; shown in full (never clamped mid-clause). */
  description?: string;
  /** Meta line, e.g. reading time or type. */
  meta?: string;
  /**
   * `icon` – leading icon slot; `thumb` – image or, without `imageSrc`, the title's initial;
   * `row` – compact single-row variant for dense lists.
   */
  variant?: "icon" | "thumb" | "row";
  /** Icon element for the `icon` variant (decorative — hidden from screen readers). */
  icon?: ReactNode;
  imageSrc?: string;
  /** Below `sm`: icon above the title and no description (it returns from `sm`); used by the home hub grid to stay compact. */
  compactOnPhone?: boolean;
};

function Leading({ variant, icon, imageSrc, title }: Pick<ContentCardProps, "variant" | "icon" | "imageSrc" | "title">) {
  if (variant === "icon" && icon) {
    return (
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
        {icon}
      </span>
    );
  }
  if (variant === "thumb") {
    return imageSrc ? (
      // eslint-disable-next-line @next/next/no-img-element -- decorative thumbnail, size is fixed by the box
      <img src={imageSrc} alt="" width={48} height={48} loading="lazy" className="size-12 shrink-0 rounded-control object-cover" />
    ) : (
      <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-control bg-surface-2 text-lg font-semibold text-accent">
        {Array.from(title.trim())[0]?.toUpperCase() ?? ""}
      </span>
    );
  }
  return null;
}

/**
 * Hub card: the whole card is one link (the title link is stretched via `CARD_LINK`), so there is
 * exactly one tab stop and a 44 px+ target. Never nest cards or put other links inside.
 */
export function ContentCard({ href, title, description, meta, variant = "icon", icon, imageSrc, compactOnPhone = false }: ContentCardProps) {
  const compact = variant === "row";
  return (
    <Card as="div" className={`${CARD_LINKED} flex items-start gap-3 ${compactOnPhone ? "flex-col sm:flex-row" : ""} ${compact ? "min-h-11 items-center py-3 sm:py-3" : ""}`}>
      <Leading variant={variant} icon={icon} imageSrc={imageSrc} title={title} />
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-md font-semibold text-ink [overflow-wrap:anywhere]">
          <Link href={href} className={CARD_LINK}>
            {title}
          </Link>
        </h3>
        {description && !compact ? <p className={`text-sm text-muted ${compactOnPhone ? "hidden sm:block" : ""}`}>{nbspPl(description)}</p> : null}
        {meta ? <p className="text-xs text-muted">{meta}</p> : null}
      </div>
    </Card>
  );
}
