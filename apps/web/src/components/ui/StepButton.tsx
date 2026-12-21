import type { ComponentProps } from "react";
import { Icon } from "./Icon";

/** Round "previous / next" chip for date and period navigation (nutrition day, calendar). 36 px on a mouse, 44 px on touch. */
export const STEP_BUTTON_CLASS =
  "btn-press inline-flex min-h-9 min-w-9 items-center justify-center rounded-pill bg-lane text-ink hover:bg-line pointer-coarse:min-h-11 pointer-coarse:min-w-11";

type StepButtonProps = Omit<ComponentProps<"button">, "children" | "aria-label"> & {
  direction: "prev" | "next";
  /** Required: the button has no visible text. */
  "aria-label": string;
};

export function StepButton({ direction, className, type = "button", ...props }: StepButtonProps) {
  return (
    <button type={type} className={[STEP_BUTTON_CLASS, className].filter(Boolean).join(" ")} {...props}>
      <Icon name="chevronRight" size={18} className={direction === "prev" ? "rotate-180" : undefined} />
    </button>
  );
}

/**
 * Quiet in-line action ("Why this target", "Dismiss", "Pick another"): text only, no pill. `accent` for a primary
 * in-line step, `muted` for dismissals. Target ≥ 40 px on a mouse, 44 px on touch.
 */
export const TEXT_BUTTON_TONES = {
  accent: "font-semibold text-accent hover:underline",
  muted: "text-muted underline",
} as const;

type TextButtonProps = ComponentProps<"button"> & { tone?: keyof typeof TEXT_BUTTON_TONES };

export function TextButton({ tone = "accent", className, type = "button", ...props }: TextButtonProps) {
  return (
    <button
      type={type}
      className={["inline-flex min-h-10 items-center px-1 text-sm pointer-coarse:min-h-11", TEXT_BUTTON_TONES[tone], className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}
