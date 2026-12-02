const CURRENT_STYLE = "text-ink underline underline-offset-4";

/** Class list for the link to the current page: always visibly marked, whether the base style is muted or ink. */
export function currentLinkClass(className: string | undefined): string {
  const base = className ?? "";
  return base.includes("text-muted")
    ? base.replace("text-muted", CURRENT_STYLE)
    : `${base} underline underline-offset-4`.trim();
}
