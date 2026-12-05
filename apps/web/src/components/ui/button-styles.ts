// Klasy przycisków bez zależności od słownika tłumaczeń — używa ich też baner w układzie głównym (każda strona).
// „Kokpit” (2026-11-09): przyciski to pigułki — niższe na myszce (40 px), pełne 44 px na dotyku.
// Jeden pełny przycisk w kolorze akcentu na ekran (primary); secondary to miękkie wypełnienie bez obrysu,
// ghost sam tekst. Usuwanie ma własne warianty (danger: sam tekst, dangerOutline: otwarcie potwierdzenia,
// dangerSolid: ostateczne potwierdzenie), nigdy kolor marki.
export type Variant = "primary" | "secondary" | "ghost" | "danger" | "dangerOutline" | "dangerSolid";
export type Size = "md" | "sm";

const base =
  "btn-press inline-flex items-center justify-center gap-2 rounded-pill py-1.5 text-center text-sm font-semibold transition-colors sm:whitespace-nowrap pointer-coarse:min-h-11 disabled:pointer-events-none disabled:bg-lane disabled:text-muted";

const sizes: Record<Size, string> = {
  md: "min-h-10 px-4",
  sm: "min-h-8 px-3",
};

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:bg-[color-mix(in_srgb,var(--accent),black_12%)]",
  secondary: "bg-lane text-ink hover:bg-line",
  ghost: "text-ink hover:bg-lane",
  danger: "text-bad hover:bg-bad-soft",
  dangerOutline: "border border-bad bg-surface text-bad hover:bg-bad-soft",
  dangerSolid: "bg-bad text-on-accent hover:bg-[color-mix(in_srgb,var(--bad),black_12%)]",
};

export const buttonClasses = (variant: Variant, size: Size, className?: string) =>
  [base, sizes[size], variants[variant], className].filter(Boolean).join(" ");
