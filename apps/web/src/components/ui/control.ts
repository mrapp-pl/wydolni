/**
 * One surface for text inputs, selects and textareas: radius, line, height, focus. Lives here (not in page-local class
 * strings) so every form control has the same 40 px / 44 px touch height and the same visible border (`line-strong`).
 * Add width and typography per control (`w-full`, `font-numeric`); pass `error` to switch the border to the error tone.
 */
export const CONTROL_SURFACE =
  "min-h-10 pointer-coarse:min-h-11 rounded-control border bg-surface px-3 text-md text-ink placeholder:text-muted focus-visible:border-accent focus-visible:outline-offset-0";

export function controlClass({ error, className }: { error?: boolean; className?: string } = {}): string {
  return [CONTROL_SURFACE, error ? "border-bad" : "border-line-strong", className].filter(Boolean).join(" ");
}
