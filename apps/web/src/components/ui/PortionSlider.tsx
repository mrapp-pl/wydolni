"use client";

import { useId } from "react";
import { stepPortion } from "@wydolni/core/progress";

/**
 * Portion control in grams: a range slider with − / + buttons in 10 g steps (decision of the app direction, §5.4).
 * Keyboard operable (native range + buttons), labelled value, 44 px targets. The value is controlled by the parent;
 * nothing is computed here beyond the step grid (`stepPortion` in core). Labels come in as props (translation files).
 */
export function PortionSlider({
  label,
  value,
  onChange,
  decreaseLabel,
  increaseLabel,
  min = 0,
  max = 1000,
  step = 10,
  unit = "g",
  formatValue,
}: {
  label: string;
  value: number;
  onChange: (grams: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** Optional display text for the value (e.g. "2,4 km"); defaults to `{value} {unit}`. */
  formatValue?: (value: number) => string;
}) {
  const id = useId();
  const clamped = Math.min(max, Math.max(min, value));
  const text = formatValue ? formatValue(clamped) : `${clamped} ${unit}`;
  const nudge = (dir: 1 | -1) => onChange(stepPortion(clamped, dir, { step, min, max }));
  const btn =
    "btn-press inline-flex size-11 shrink-0 items-center justify-center rounded-pill bg-lane text-lg font-semibold text-ink hover:bg-line disabled:pointer-events-none disabled:text-muted";
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        <output htmlFor={id} className="text-md font-semibold tabular-nums text-ink">
          {text}
        </output>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} aria-label={decreaseLabel} disabled={clamped <= min} onClick={() => nudge(-1)}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={clamped}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-valuetext={text}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-accent"
        />
        <button type="button" className={btn} aria-label={increaseLabel} disabled={clamped >= max} onClick={() => nudge(1)}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}
