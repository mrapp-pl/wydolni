import { Badge } from "./Badge";
import { Icon } from "./Icon";

export type SyncState = "synced" | "queued" | "offline";

/**
 * Sync state of logged data. Quiet when everything is synced (renders nothing unless `showSynced`), because the
 * direction says "sync state when not synced". Always icon + word. Labels come from translation files via props.
 * `queued` needs the number of waiting entries.
 */
export function SyncBadge({
  state,
  queued = 0,
  labels,
  showSynced = false,
}: {
  state: SyncState;
  queued?: number;
  labels: { synced: string; queued: (count: number) => string; offline: string };
  showSynced?: boolean;
}) {
  if (state === "synced" && !showSynced) return null;
  const text = state === "synced" ? labels.synced : state === "queued" ? labels.queued(queued) : labels.offline;
  const tone = state === "synced" ? "ok" : state === "queued" ? "warn" : "muted";
  const icon = state === "synced" ? "check" : state === "queued" ? "clock" : "alert";
  return (
    <span role="status">
      <Badge tone={tone} size="xs" icon={<Icon name={icon} size={14} />}>
        {text}
      </Badge>
    </span>
  );
}
