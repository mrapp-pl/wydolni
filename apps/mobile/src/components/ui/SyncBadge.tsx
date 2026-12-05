import { Badge } from "./Badge";

export type SyncState = "synced" | "queued" | "offline";

/**
 * Stan synchronizacji zapisanych danych. Cicho, gdy wszystko zsynchronizowane (chyba że `showSynced`) — kierunek mówi
 * „stan synchronizacji, gdy nie jest zsynchronizowany”. Zawsze słowo, nie sam kolor. Napisy przychodzą z plików tłumaczeń.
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
  return <Badge tone={state === "synced" ? "ok" : state === "queued" ? "warn" : "neutral"}>{text}</Badge>;
}
