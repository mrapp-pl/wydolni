import type { ReactNode } from "react";

/**
 * Result first: the number is the biggest thing on the screen (40–72 px, tabular, bold), the unit is muted,
 * and one context line explains it. Use `live` when the value changes while the user types (announced politely).
 */
export function ResultHero({
  value,
  unit,
  context,
  live = false,
  children,
}: {
  value: string;
  unit?: string;
  context?: string;
  live?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1" {...(live ? { role: "status", "aria-live": "polite" as const } : {})}>
      <p className="flex flex-wrap items-baseline gap-x-2 text-ink">
        <span className="text-[40px] leading-none font-bold tabular-nums sm:text-[56px] wide:text-[72px]">{value}</span>
        {unit ? <span className="text-lg font-medium text-muted">{unit}</span> : null}
      </p>
      {context ? <p className="text-md text-muted">{context}</p> : null}
      {children}
    </div>
  );
}
