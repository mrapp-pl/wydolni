"use client";

import { useState, useSyncExternalStore } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { Button } from "@/components/ui/Button";
import { clearRemovedActivity, getRemovedActivity, subscribeRemovedActivity } from "@/lib/removed-activity";

const none = () => null;

/** "Training deleted — Undo" on the journal list, right after a delete on the detail page (live region). */
export function RemovedActivityNotice({ repo, onRestored }: { repo: ActivitiesRepo; onRestored: () => void }) {
  const removed = useSyncExternalStore(subscribeRemovedActivity, getRemovedActivity, none);
  const [failed, setFailed] = useState(false);

  async function undo() {
    if (!removed) return;
    setFailed(false);
    try {
      await repo.restore(removed.activity, removed.stream);
      clearRemovedActivity();
      onRestored();
    } catch {
      clearRemovedActivity();
      setFailed(true);
    }
  }

  if (removed) {
    return (
      <p role="status" className="flex flex-wrap items-center gap-3 text-md text-ink">
        {t("journal.detail.deleted")}
        <Button variant="ghost" onClick={() => void undo()}>
          {t("nutrition.meals.undo")}
        </Button>
      </p>
    );
  }
  return failed ? (
    <p role="alert" className="text-md text-bad">
      {t("journal.detail.restoreError")}
    </p>
  ) : null;
}
