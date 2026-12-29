"use client";

import { useId, useState } from "react";
import { RUN_NOTE_MAX_LENGTH, runNoteChange } from "@wydolni/core/run-note";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { controlClass } from "@/components/ui/control";
import { SaveError } from "@/components/ui/SaveError";
import { useSave } from "@/components/ui/useSave";
import { useHasCoach } from "@/lib/coaching";
import { repos } from "./data";

/**
 * "Jak poszło?" under a finished session (#2442). A saved note is shown first and opens for editing; the write is
 * guarded by the row's version, so a note changed elsewhere in the meantime is never overwritten unseen.
 */
export function RunNote({ row, onChanged }: { row: PlanDayRow; onChanged: () => void }) {
  const id = useId();
  const coached = useHasCoach();
  const stored = row.athlete_note?.trim() || null;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const saving = useSave();

  if (stored !== null && !editing) {
    return (
      <div className="flex flex-col items-start gap-1">
        <p className="text-sm text-muted">{t("plan.runNote.saved")}</p>
        <p className="w-full max-w-prose whitespace-pre-wrap break-words text-md text-ink">{stored}</p>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => {
            setDraft(stored);
            setEditing(true);
          }}
        >
          {t("plan.runNote.edit")}
        </Button>
      </div>
    );
  }

  const change = runNoteChange(draft, stored);
  return (
    <form
      className="flex flex-col items-start gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (change === undefined) return;
        const ok = await saving.run(() => repos().plan.update(row.id, { athlete_note: change }, row));
        setEditing(!ok); // a failed save keeps the typed text on screen
        onChanged();
      }}
    >
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {t("plan.runNote.label")}
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={RUN_NOTE_MAX_LENGTH}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-describedby={coached ? `${id}-hint` : undefined}
        className={controlClass({ className: "w-full py-2" })}
      />
      {coached ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {t("plan.runNote.coachHint")}
        </p>
      ) : null}
      <SaveError show={saving.error} />
      {saving.error && stored !== null ? (
        <p className="text-sm text-muted">
          {t("plan.runNote.storedNow")} {stored}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" size="sm" disabled={saving.busy || change === undefined}>
          {t("plan.runNote.save")}
        </Button>
        {editing ? (
          <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
            {t("plan.runNote.cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
