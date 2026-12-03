import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "./Card";
import { CARD_LINK, CARD_LINKED } from "./card-link";

export type GoalTone = "accent" | "move" | "food" | "body" | "rest";

// Literal class names so Tailwind sees them.
const TONE: Record<GoalTone, string> = {
  accent: "bg-accent-soft text-accent",
  move: "bg-move-soft text-move",
  food: "bg-food-soft text-food",
  body: "bg-body-soft text-body",
  rest: "bg-rest-soft text-rest",
};

/** One runner goal (e.g. "Przed startem"): area-coloured icon, name, hint and tool count. The whole tile is one link. */
export function GoalTile({ href, name, hint, count, icon, tone = "accent" }: { href: string; name: string; hint: string; count: string; icon: ReactNode; tone?: GoalTone }) {
  return (
    <Card as="div" className={`${CARD_LINKED} flex min-h-11 items-center gap-3`}>
      <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-control ${TONE[tone]}`}>
        {icon}
      </span>
      <div className="flex min-w-0 flex-col">
        <h3 className="text-md font-semibold text-ink">
          <Link href={href} className={CARD_LINK}>
            {name}
          </Link>
        </h3>
        <p className="text-sm text-muted">{hint}</p>
        <p className="text-xs text-muted">{count}</p>
      </div>
    </Card>
  );
}
