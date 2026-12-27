"use client";

import { useEffect, useRef, useState } from "react";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import type { PlanLinks } from "@wydolni/data/plan-link";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { takeRemoved } from "./removed-activity";

type Pending = NonNullable<ReturnType<typeof takeRemoved>>;

/** "Workout deleted — Undo" on the journal list after deleting from the detail page; a live region for the window. */
export function RemovedBanner({ repo, links, onRestored }: { repo: Pick<ActivitiesRepo, "restore">; links?: Pick<PlanLinks, "restore">; onRestored: () => void }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const found = takeRemoved();
    if (!found) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from module memory on arrival
    setPending(found);
    timer.current = setTimeout(() => setPending(null), found.msLeft);
    return () => clearTimeout(timer.current);
  }, []);

  async function undo() {
    if (!pending) return;
    const { activity, stream } = pending;
    clearTimeout(timer.current);
    setPending(null);
    try {
      await repo.restore(activity, stream);
      await links?.restore(activity).catch(() => undefined);
      setMessage(t("journal.detail.removedRestored"));
      onRestored();
    } catch {
      // The run exists only here now, so a failed save (no connection) must not end the chance to bring it back.
      setPending(pending);
      setMessage(t("journal.detail.removedFailed"));
    }
  }

  return (
    <div role="status" aria-live="polite">
      {pending ? (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-md text-ink">{message ?? t("journal.detail.removedNotice")}</span>
          <Button variant="secondary" size="sm" onClick={() => void undo()}>
            {t(message ? "common.retry" : "journal.detail.removedUndo")}
          </Button>
        </Card>
      ) : message ? (
        <p className="text-sm text-muted">{message}</p>
      ) : null}
    </div>
  );
}
