import type { ReactNode } from "react";
import { BigNumber, type BigNumberSize } from "./BigNumber";
import { Card } from "./Card";
import type { GoalTone } from "./GoalTile";
import { Caption } from "./Caption";

// Literal class names so Tailwind sees them. The area colour is carried by the icon chip only, never by the number.
const CHIP: Record<GoalTone, string> = {
  accent: "bg-accent-soft text-accent",
  move: "bg-move-soft text-move",
  food: "bg-food-soft text-food",
  body: "bg-body-soft text-body",
  rest: "bg-rest-soft text-rest",
};

/** Number-first tile: label (xs) with optional area icon, big number with unit, one context line. Not a link. */
export function Stat({
  label,
  value,
  unit,
  hint,
  icon,
  tone = "accent",
  size = "tile",
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  icon?: ReactNode;
  tone?: GoalTone;
  size?: BigNumberSize;
}) {
  return (
    <Card as="div" className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {icon ? (
          <span aria-hidden="true" className={`flex size-7 shrink-0 items-center justify-center rounded-control ${CHIP[tone]}`}>
            {icon}
          </span>
        ) : null}
        <Caption as="p">{label}</Caption>
      </div>
      <BigNumber value={value} unit={unit} size={size} />
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </Card>
  );
}

/** 2 columns on phone, 4 from `wide` — `Stat` tiles sit on the 12 px list gap. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 wide:grid-cols-4">{children}</div>;
}
