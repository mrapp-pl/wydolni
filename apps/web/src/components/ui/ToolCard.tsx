import Link from "next/link";
import type { ReactNode } from "react";
import { nbspPl } from "@wydolni/core/text";
import { Card } from "./Card";
import { CARD_LINK, CARD_LINKED } from "./card-link";

/**
 * Featured tool: icon, name, one-line benefit and an example result as a big number. The example MUST come from
 * `@wydolni/core` (never typed by hand). A value always has a unit (ux-kierunek §13 decision 14) and the card carries
 * no `RouteLine` (decision 13: one per hub header, not per card). The whole card is one link.
 */
export function ToolCard({
  href,
  title,
  benefit,
  exampleLabel,
  exampleValue,
  exampleUnit,
  icon,
}: {
  href: string;
  title: string;
  benefit: string;
  exampleLabel: string;
  exampleValue: string;
  exampleUnit: string;
  icon?: ReactNode;
}) {
  return (
    <Card as="div" className={`${CARD_LINKED} flex flex-col gap-3`}>
      <div className="flex items-start gap-3">
        {icon ? (
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            {icon}
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-md font-semibold text-ink [overflow-wrap:anywhere]">
            <Link href={href} className={CARD_LINK}>
              {title}
            </Link>
          </h3>
          <p className="text-sm text-muted">{nbspPl(benefit)}</p>
        </div>
      </div>
      <p className="flex flex-col gap-0.5">
        <span className="text-xs text-muted">{exampleLabel}</span>
        <span className="flex flex-wrap items-baseline gap-x-1.5 text-ink">
          <span className="text-[32px] leading-none font-bold tabular-nums">{exampleValue}</span>
          <span className="text-sm font-medium text-muted">{exampleUnit}</span>
        </span>
      </p>
    </Card>
  );
}
