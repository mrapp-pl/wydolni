import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "muted" | "outline" | "accent" | "ok" | "warn" | "bad" | "move" | "food" | "body" | "rest" | "ink" | "moveStrong" | "moveTint";
export type BadgeSize = "sm" | "xs";

// Literal class names so Tailwind sees them. ok/warn/bad must always come with a word (or icon) — colour is never the only signal.
const TONES: Record<BadgeTone, string> = {
  neutral: "bg-lane text-ink",
  muted: "bg-lane text-muted",
  outline: "border border-line text-muted",
  accent: "bg-accent-soft text-accent",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  move: "bg-move-soft text-move",
  food: "bg-food-soft text-food",
  body: "bg-body-soft text-body",
  rest: "bg-rest-soft text-rest",
  // Plan unit markers: race day (solid ink), quality session (solid area colour), long run (area track, ink text).
  ink: "bg-ink text-bg",
  moveStrong: "bg-move text-on-accent",
  moveTint: "bg-move/22 text-ink",
};

const SIZES: Record<BadgeSize, string> = { sm: "px-2 py-0.5 text-sm font-semibold", xs: "px-2 py-0.5 text-xs font-medium" };

/** The one pill label of the system (status, unit code, area). A `<span>`, never interactive — links use `Card`/`Button`. */
export function Badge({
  tone = "neutral",
  size = "sm",
  icon,
  children,
  className,
  title,
}: {
  tone?: BadgeTone;
  size?: BadgeSize;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  // Both utilities on one element: the stylesheet order decides and `nowrap` wins, so a long badge ran out of its card on a 320 px phone.
  const wraps = className?.split(" ").includes("whitespace-normal") ?? false;
  return (
    <span
      title={title}
      className={["inline-flex shrink-0 items-center gap-1 rounded-pill", wraps ? "" : "whitespace-nowrap", SIZES[size], TONES[tone], className].filter(Boolean).join(" ")}
    >
      {icon ? <span aria-hidden="true" className="flex">{icon}</span> : null}
      {children}
    </span>
  );
}
