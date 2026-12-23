"use client";

import { useEffect, useRef, useState } from "react";
import type { ActivityRow } from "@wydolni/data/activities";
import { canLinkToPlan } from "@wydolni/data/plan-link";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayLabel } from "@/components/plan/format";
import { Button } from "@/components/ui/Button";
import { useSave } from "@/components/ui/useSave";
import { SelectField } from "./controls";
import { rememberMatchDismissed, sessionName, type PlanSession } from "./plan-session";

/**
 * One line under the workout's title: which planned session it was. The runner answers a doubtful match or corrects the
 * link by hand; a coach only reads. Nothing is shown when the plan has no session around that day.
 */
export function PlanSessionLine({
  activity,
  plan,
  readOnly = false,
  onLink,
  onDismiss,
}: {
  activity: ActivityRow;
  plan: PlanSession | null;
  readOnly?: boolean;
  onLink: (row: PlanDayRow | null) => Promise<void>;
  onDismiss: () => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const save = useSave();
  const field = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  // The button that opened the list disappears with it: focus goes to the list and comes back after the choice.
  useEffect(() => {
    if (choosing) field.current?.querySelector("select")?.focus();
    else if (opened.current) trigger.current?.focus();
    opened.current = choosing;
  }, [choosing]);

  if (!plan) return null;
  const { session, ask } = plan;
  const editable = !readOnly && canLinkToPlan(activity);
  const says = (row: PlanDayRow, sameDay: "journal.plan.linked" | "journal.plan.question", otherDay: "journal.plan.linkedDay" | "journal.plan.questionDay") =>
    row.day === activity.local_date ? t(sameDay, { what: sessionName(row) }) : t(otherDay, { what: sessionName(row), day: dayLabel(row.day) });

  if (!session && (!editable || plan.choices.length === 0)) return null;

  const link = (row: PlanDayRow | null) =>
    save.run(async () => {
      if (!row) rememberMatchDismissed(activity.id);
      await onLink(row);
      setChoosing(false);
    });

  return (
    <div className="flex flex-col gap-2">
      {choosing ? (
        <div ref={field} className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 grow sm:max-w-md">
            <SelectField
              label={t("journal.plan.field")}
              value={session?.id ?? ""}
              disabled={save.busy}
              onChange={(event) => void link(plan.choices.find((r) => r.id === event.currentTarget.value) ?? null)}
            >
              <option value="">{t("journal.plan.none")}</option>
              {plan.choices.map((r) => (
                <option key={r.id} value={r.id}>
                  {`${dayLabel(r.day)}: ${sessionName(r)}`}
                </option>
              ))}
            </SelectField>
          </div>
          <Button variant="ghost" onClick={() => setChoosing(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p aria-live="polite" className="text-md text-ink empty:hidden">
            {session ? says(session, "journal.plan.linked", "journal.plan.linkedDay") : ask && editable ? says(ask, "journal.plan.question", "journal.plan.questionDay") : null}
          </p>
          {editable && ask && !session ? (
            <>
              <Button size="sm" variant="secondary" disabled={save.busy} onClick={() => void link(ask)}>
                {t("journal.plan.yes")}
              </Button>
              <Button size="sm" variant="ghost" disabled={save.busy} onClick={onDismiss}>
                {t("journal.plan.no")}
              </Button>
            </>
          ) : editable ? (
            <Button ref={trigger} size="sm" variant="ghost" onClick={() => setChoosing(true)}>
              {t(session ? "journal.plan.change" : "journal.plan.choose")}
            </Button>
          ) : null}
        </div>
      )}
      {save.error ? (
        <p role="alert" className="text-sm text-bad">
          {t("common.saveError")}
        </p>
      ) : null}
    </div>
  );
}
