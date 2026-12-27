import type { Domain } from "@wydolni/ui-tokens";
import { progressOf } from "@wydolni/core/progress";
import { DOMAIN_FILL, DOMAIN_TRACK } from "./domain-tone";

export interface MacroBar {
  key: string;
  /** Visible name ("Białko"). */
  label: string;
  value: number;
  /** Daily target; omit (or 0) when there is none — the row then shows the bare value. */
  target?: number;
  /** Replaces the formatted target in the text (e.g. a range "250–300"); `target` still drives the bar. */
  targetText?: string;
  unit: string;
  /** Small muted line under the bar (e.g. "4,1 g/kg"); omit for none. */
  caption?: string;
}

/**
 * Rows of "name — value / target — bar" for macros (or any set of same-area quantities). Server component.
 * The number always sits next to its target; the bar is a mark, not the message. Excess is shown with a "!" shape
 * at the end of the bar and the word in `overLabel`, so it reads without colour.
 */
export function MacroBars({
  bars,
  domain = "food",
  overLabel,
  formatValue = (n) => String(Math.round(n)),
  ariaLabel,
}: {
  bars: readonly MacroBar[];
  domain?: Domain;
  overLabel: string;
  formatValue?: (n: number) => string;
  ariaLabel: string;
}) {
  return (
    <ul className="flex flex-col gap-3" aria-label={ariaLabel}>
      {bars.map((bar) => {
        const p = progressOf(bar.value, bar.target ?? 0);
        const text = `${formatValue(bar.value)}${bar.target ? ` / ${bar.targetText ?? formatValue(bar.target)}` : ""} ${bar.unit}`;
        return (
          <li key={bar.key} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-ink">{bar.label}</span>
              <span className="text-sm text-muted tabular-nums">
                {text}
                {p.state === "over" ? <span className="ml-1.5 font-semibold text-ink">· {overLabel}</span> : null}
              </span>
            </div>
            {bar.target ? (
              <div
                className={`h-2 w-full overflow-hidden rounded-pill ${DOMAIN_TRACK[domain]}`}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={Math.round(bar.target)}
                aria-valuenow={Math.round(Math.min(bar.value, bar.target))}
                aria-valuetext={text}
                aria-label={bar.label}
              >
                <div className={`h-full rounded-pill ${DOMAIN_FILL[domain]}`} style={{ width: `${Math.round(p.fraction * 100)}%` }} />
              </div>
            ) : null}
            {bar.caption ? <span className="text-sm text-muted tabular-nums">{bar.caption}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}
