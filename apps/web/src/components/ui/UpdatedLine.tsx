"use client";

import { updatedClock } from "@wydolni/core/data-freshness";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "./Button";

/**
 * Quiet "Updated 14:05" line with a text "Refresh" button for panel screens that read local data.
 * The time is Europe/Warsaw (core); the status text changes on every reload, so assistive tech announces the result.
 * Render it only once the data is loaded (hidden while loading).
 */
export function UpdatedLine({ updatedAt, onRefresh }: { updatedAt: number | null; onRefresh: () => void }) {
  const clock = updatedAt === null ? null : updatedClock(updatedAt);
  if (clock === null) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p role="status" className="text-sm text-muted">
        {t("common.updatedAt", { time: clock })}
      </p>
      <Button variant="ghost" size="sm" onClick={onRefresh}>
        {t("common.refresh")}
      </Button>
    </div>
  );
}
