import type { Domain } from "@wydolni/ui-tokens";
import { DOMAIN_FILL, DOMAIN_TRACK } from "./domain-tone";

/** Wear/limit states that override the area colour (always paired with a word next to the bar). */
export type ProgressStatus = "warn" | "bad";

const STATUS_FILL: Record<ProgressStatus, string> = { warn: "bg-warn", bad: "bg-bad" };

const clamp01 = (value: number) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

/**
 * The one thin progress bar of the panel (fraction 0…1, excess clipped to a full bar). Server component.
 * The fill is the area colour on a 22 % track of the same colour; `status` swaps the fill for warn/bad.
 * The bar is a mark, not the message: the value always stands next to it as text, and `label` names it for screen readers.
 * For a value against a daily target use `MacroBars`; for a single big figure use `ProgressRing`.
 */
export function ProgressBar({
  fraction,
  label,
  domain = "move",
  status,
}: {
  fraction: number;
  label: string;
  domain?: Domain;
  status?: ProgressStatus;
}) {
  const pct = Math.round(clamp01(fraction) * 100);
  return (
    <div
      className={`h-2 w-full overflow-hidden rounded-pill ${DOMAIN_TRACK[domain]}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
    >
      <div className={`h-full rounded-pill ${status ? STATUS_FILL[status] : DOMAIN_FILL[domain]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
