import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

export type NoticeTone = "info" | "ok" | "warn" | "bad";

// Info is neutral (not green): brand green means "action" or "all good", not "read this".
// Every tone has its own icon — colour is never the only signal.
const TONES: Record<NoticeTone, { box: string; icon: string; name: "info" | "check" | "alert"; role?: "status" | "alert" }> = {
  info: { box: "border-line bg-zebra", icon: "text-muted", name: "info" },
  ok: { box: "border-ok/30 bg-ok-soft", icon: "text-ok", name: "check", role: "status" },
  warn: { box: "border-warn/30 bg-warn-soft", icon: "text-warn", name: "alert", role: "status" },
  bad: { box: "border-bad/30 bg-bad-soft", icon: "text-bad", name: "alert", role: "alert" },
};

/** Live-region role a notice announces with (none for info or when `announce` is false). */
export function noticeRole(tone: NoticeTone, announce = true): "status" | "alert" | undefined {
  return announce ? TONES[tone].role : undefined;
}

/**
 * The one notice box of the app (info, success, warning, error): icon box, optional title, body.
 * `announce` (default true): ok/warn → role=status, bad → role=alert; pass false when the notice already
 * sits inside an aria-live region, to avoid double announcing. Server component.
 */
export function Notice({
  tone = "info",
  title,
  announce = true,
  children,
}: {
  tone?: NoticeTone;
  title?: string;
  announce?: boolean;
  children: ReactNode;
}) {
  const s = TONES[tone];
  return (
    <div role={noticeRole(tone, announce)} className={["flex gap-2 rounded-control border px-3 py-2 text-md text-ink", s.box].join(" ")}>
      <Icon name={s.name} size={20} className={["mt-0.5 shrink-0", s.icon].join(" ")} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}
