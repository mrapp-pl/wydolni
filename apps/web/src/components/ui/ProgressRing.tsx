import type { ReactNode } from "react";
import type { Domain } from "@wydolni/ui-tokens";
import { progressOf, type Progress } from "@wydolni/core/progress";
import { DOMAIN_STROKE, DOMAIN_STROKE_TRACK } from "./domain-tone";
import { Icon } from "./Icon";

/**
 * Progress ring for "how am I doing today" (value against its target). Server component, SVG only.
 *   - the arc is in the area colour; the track is the same colour at 22 %;
 *   - past the target the ring stays full and a second, thinner lap shows the excess;
 *   - the state is never colour alone: `stateLabel` ("na celu", "ponad cel") is printed under the number with an icon;
 *   - `label` is the full text alternative read by screen readers ("Kalorie: 1 820 z 2 400 kcal").
 * The centre takes the big number (`children`); nothing in the centre is computed here.
 */
export function ProgressRing({
  domain,
  value,
  target,
  label,
  stateLabel,
  size = 120,
  stroke = 10,
  children,
}: {
  domain: Domain;
  value: number;
  target: number;
  label: string;
  /** Short words for the state, printed with an icon so colour is not the only signal. */
  stateLabel?: Partial<Record<"met" | "over", string>>;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const p: Progress = progressOf(value, target);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const rOver = r - stroke * 0.9;
  const cOver = 2 * Math.PI * rOver;
  const word = p.state === "met" || p.state === "over" ? stateLabel?.[p.state] : undefined;
  return (
    <div className="relative inline-flex shrink-0 flex-col items-center" style={{ width: size }}>
      <div className="relative" style={{ width: size, height: size }} role="img" aria-label={label}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={DOMAIN_STROKE_TRACK[domain]} />
          {p.fraction > 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${c * p.fraction} ${c}`}
              className={DOMAIN_STROKE[domain]}
            />
          ) : null}
          {p.over > 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={rOver}
              fill="none"
              strokeWidth={stroke * 0.45}
              strokeLinecap="round"
              strokeDasharray={`${cOver * Math.min(1, p.over)} ${cOver}`}
              className="stroke-ink"
            />
          ) : null}
        </svg>
        {children ? (
          <span aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center text-ink">
            {children}
          </span>
        ) : null}
      </div>
      {word ? (
        <span className="mt-1 flex items-center gap-1 text-xs font-medium text-muted">
          <Icon name={p.state === "met" ? "check" : "alert"} size={14} className="shrink-0" />
          {word}
        </span>
      ) : null}
    </div>
  );
}
