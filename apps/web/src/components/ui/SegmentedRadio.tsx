import { useId, type ReactNode } from "react";

/** Track behind a segmented switch: one pill-in-a-lane shape for every switch in the app (calculators, nutrition, theme, plan). */
export const SEGMENT_TRACK = "rounded-card bg-lane p-0.5";

/** One option of a segmented switch: selected = filled `ink` with `bg` text (no green), ≥ 44 px on touch. */
export function segmentClass(active: boolean): string {
  return [
    "min-h-8 rounded-pill px-2.5 text-sm transition-colors min-[400px]:px-3 pointer-coarse:min-h-11",
    active ? "bg-ink font-semibold text-bg" : "font-medium text-muted hover:text-ink",
  ].join(" ");
}

const SEGMENT_LABEL = "flex cursor-pointer items-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent";

type SegmentedRadioProps<T extends string> = {
  value: T | null;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  /** Radio group name; generated when omitted. */
  name?: string;
  className?: string;
};

/**
 * Segmented switch built on native radio inputs (browser arrow-key navigation and checked state, no JS focus logic).
 * Render it inside a `<fieldset>` with a `<legend>` — use `SegmentedField` when you need the label too.
 */
export function SegmentedRadio<T extends string>({ value, options, onChange, name, className }: SegmentedRadioProps<T>) {
  const generated = useId();
  const group = name ?? generated;
  return (
    <div className={[SEGMENT_TRACK, "flex w-fit max-w-full flex-wrap gap-0.5", className].filter(Boolean).join(" ")}>
      {options.map((o) => {
        const checked = o.value === value;
        return (
          <label key={o.value} className={`${SEGMENT_LABEL} ${segmentClass(checked)}`}>
            <input type="radio" name={group} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}

/** Labelled segmented switch: fieldset + legend (visible or screen-reader only) + `SegmentedRadio`. */
export function SegmentedField<T extends string>({
  label,
  hideLabel,
  ...rest
}: SegmentedRadioProps<T> & { label: string; hideLabel?: boolean }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className={hideLabel ? "sr-only" : "mb-1 text-sm font-medium text-ink"}>{label}</legend>
      <SegmentedRadio {...rest} />
    </fieldset>
  );
}
