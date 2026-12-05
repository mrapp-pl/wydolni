import type { ButtonHTMLAttributes } from "react";

/**
 * Toggle chip for filters (`aria-pressed`): one pill shape, ≥ 44 px tall, hover border. Selected = filled `ink` with
 * `bg` text (the switch pattern from IDENTYFIKACJA.md — no green, so the one accent button on a screen stays unique).
 * Use for "show only …" filters; for jump links use `ChipLink` / `CategoryChips`.
 */
export function FilterChip({ pressed, className, children, ...rest }: { pressed: boolean } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed">) {
  return (
    <button
      type="button"
      {...rest}
      aria-pressed={pressed}
      className={[
        "btn-press inline-flex min-h-11 items-center justify-center rounded-pill border px-4 text-sm font-medium transition-colors",
        pressed ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink hover:border-ink",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </button>
  );
}
