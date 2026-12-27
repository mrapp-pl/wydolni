import { useId, type ReactNode } from "react";

/** Track behind a segmented switch: one pill-in-a-lane shape for every switch in the app (calculators, nutrition, theme, plan). */
export const SEGMENT_TRACK = "rounded-card bg-lane p-0.5";

/** One option of a segmented switch: selected = filled `ink` with `bg` text (no green), ≥ 44 px on touch. */
export function segmentClass(active: boolean): string {
  return `min-h-8 rounded-pill px-3 text-sm pointer-coarse:min-h-11 ${active ? "bg-ink font-semibold text-bg" : "font-medium text-muted hover:text-ink"}`;
}

type SegmentedRadioProps<T extends string> = {
  value: T | null;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  /** Radio group name; generated when omitted. */
  name?: string;
  /** Group label: the switch is wrapped in a `fieldset` + `legend`. */
  label: string;
  /** Label for screen readers only (a heading sits next to the switch). */
  hideLabel?: boolean;
  /** A required choice is missing: marks the first option, so `focusFirstInvalid` can land on it (the message stays with the form). */
  invalid?: boolean;
};

/**
 * Segmented switch built on native radio inputs (browser arrow-key navigation and checked state, no JS focus logic).
 * Inside an existing fieldset (theme switch) use `SEGMENT_TRACK` and `segmentClass` directly.
 */
export function SegmentedRadio<T extends string>({ value, options, onChange, name, label, hideLabel, invalid }: SegmentedRadioProps<T>) {
  const generated = useId();
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className={hideLabel ? "sr-only" : "mb-1 text-sm font-medium text-ink"}>{label}</legend>
      <div className={`${SEGMENT_TRACK} flex w-fit max-w-full flex-wrap gap-0.5`}>
        {options.map((o, i) => (
          <label
            key={o.value}
            className={`flex cursor-pointer items-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${segmentClass(o.value === value)}`}
          >
            <input type="radio" name={name ?? generated} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} data-invalid={(invalid && i === 0) || undefined} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
