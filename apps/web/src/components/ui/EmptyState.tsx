import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { TrackLanes } from "./TrackLanes";

type EmptyStateProps = {
  icon: IconName;
  /** Jedno zdanie: co tu będzie albo co zrobić. Bez przykładowych (fałszywych) danych. */
  text: string;
  /** Opcjonalna akcja — tylko taka, która naprawdę działa. */
  action?: ReactNode;
  /**
   * `page` — first-use screen: track-lane graphic, heading, one sentence, one action. Needs `title`
   * and renders an `h2` (the screen's own header owns the single `h1`).
   */
  variant?: "compact" | "page";
  title?: string;
  /** Result of a user action (filter, search) that changes in place: announce it politely (`role="status"`). */
  live?: boolean;
};

export function EmptyState({ icon, text, action, variant = "compact", title, live = false }: EmptyStateProps) {
  if (variant === "page" && title) {
    return (
      <div className="relative isolate flex flex-col items-center gap-3 overflow-hidden px-4 py-10 text-center">
        <TrackLanes lanes={5} className="absolute inset-0 -z-10 h-full w-full opacity-70 print:hidden" />
        <span className="flex h-12 w-12 items-center justify-center rounded-pill bg-accent-soft text-accent">
          <Icon name={icon} size={24} />
        </span>
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <p className="max-w-prose text-md text-muted">{text}</p>
        {action}
      </div>
    );
  }
  return (
    <div role={live ? "status" : undefined} className="flex flex-col items-center gap-3 px-4 py-6 text-center">
      <Icon name={icon} size={24} className="text-muted" />
      <p className="max-w-prose text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}
