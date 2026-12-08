import type { HTMLAttributes } from "react";

type CaptionProps = HTMLAttributes<HTMLElement> & {
  /** Element: `span` (default), `p`, `dt` or `h3` — pick the one with the right semantics. */
  as?: "span" | "p" | "dt" | "h3";
};

/** Small tile/stat label (12 px, medium, muted). The one role for "name of a number"; never for body text. */
export function Caption({ as: Tag = "span", className, ...props }: CaptionProps) {
  return <Tag className={["text-xs font-medium text-muted", className].filter(Boolean).join(" ")} {...props} />;
}
