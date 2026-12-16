import type { ReactNode } from "react";
import { BigNumber } from "./BigNumber";

/**
 * Number-first item for a description list: label (`dt`) above a tabular number with its unit (`dd`), optional hint.
 * The flat sibling of `Stat` (which is a card of its own) — use it inside a card that already exists, in a `MetricList`.
 * `null` value renders nothing, so optional measurements need no wrapper `if`.
 */
export function Metric({
  label,
  value,
  unit,
  hint,
  labelClassName = "text-sm text-muted",
}: {
  label: string;
  value: string | null;
  unit?: string;
  hint?: ReactNode;
  labelClassName?: string;
}) {
  if (value === null) return null;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className={`truncate ${labelClassName}`}>{label}</dt>
      <dd>
        <BigNumber value={value} unit={unit} size="tile" />
      </dd>
      {/* The hint wraps instead of truncating: at 320 px "średnia z 6 tygodni" read "średnia z …" (#926). */}
      {hint ? <dd className="text-sm break-words text-muted">{hint}</dd> : null}
    </div>
  );
}

const COLS = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  auto: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
} as const;

/** Grid for `Metric` items: `<dl>` so the label/value pairs stay announced as pairs. */
export function MetricList({ cols = "auto", children }: { cols?: keyof typeof COLS; children: ReactNode }) {
  return <dl className={`grid gap-x-4 gap-y-3 ${COLS[cols]}`}>{children}</dl>;
}
