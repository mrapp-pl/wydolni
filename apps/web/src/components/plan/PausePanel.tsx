"use client";

import { useEffect, useState } from "react";
import { addDays } from "@wydolni/core/calendar";
import { pausePlan } from "@wydolni/core/plan-adapt";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { changeText, toAdaptDay } from "./adapt";
import { useApplyChanges } from "./useApplyChanges";
import { repos } from "./data";
import { dayLabel } from "./format";
import { SectionTitle, Select } from "./ui";
import { Notice } from "@/components/ui/Notice";

const PAUSE_OPTIONS = [3, 5, 7, 10, 14, 21, 28] as const;
/** Plan, który wczytujemy do podglądu pauzy (dni od dziś). */
const LOOKAHEAD_DAYS = 400;

/** „Pauza planu” (choroba, urlop): przesuwa cały plan o N dni i pokazuje łagodny powrót; zapis dopiero po akceptacji. */
export function PausePanel({ today, onApplied }: { today: string; onApplied: () => void }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<number>(7);
  const [rows, setRows] = useState<PlanDayRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const saving = useApplyChanges(() => setVersion((v) => v + 1));

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void repos()
      .plan.listRange(today, addDays(today, LOOKAHEAD_DAYS))
      .then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [open, today, version]);

  const proposal = rows ? pausePlan(rows.map(toAdaptDay), { from: today, days }) : null;
  const moved = proposal?.shifts.filter((c) => c.action === "move").length ?? 0;
  const dropped = proposal?.shifts.filter((c) => c.action === "skip") ?? [];
  const comeback = proposal?.comeback.changes.filter((c) => c.action !== "keep") ?? [];

  async function apply() {
    if (!rows || !proposal) return;
    const count = await saving.apply([...proposal.shifts, ...comeback], rows);
    if (count === null) return;
    setMessage(tp("plan.pause.applied", count));
    setOpen(false);
    setRows(null);
    onApplied();
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {t("plan.pause.open")}
        </Button>
        {message ? (
          <p className="text-md text-ok" role="status">
            {message}
          </p>
        ) : null}
      </div>
    );
  }

  const byId = new Map((rows ?? []).map((r) => [r.id, r]));
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        action={
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("plan.adapt.close")}
          </Button>
        }
      >
        {t("plan.pause.title")}
      </SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.pause.lead")}</p>
      <Select label={t("plan.pause.days")} value={String(days)} onChange={(e) => setDays(Number(e.target.value))} className="min-w-0 basis-40">
        {PAUSE_OPTIONS.map((d) => (
          <option key={d} value={d}>
            {tp("plan.adapt.daysValue", d)}
          </option>
        ))}
      </Select>
      {proposal ? (
        <div className="flex flex-col gap-2">
          <p className="text-md text-ink">{moved === 0 ? t("plan.pause.nothing") : t("plan.pause.summary", { count: tp("plan.pause.workouts", moved), date: dayLabel(proposal.resumeDate) })}</p>
          {proposal.raceAffected ? <Notice tone="warn">{t("plan.pause.raceAffected")}</Notice> : null}
          {dropped.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {dropped.map((c) => (
                <li key={c.id} className="rounded-control border border-line px-3 py-2 text-md text-ink">
                  {changeText(c, byId.get(c.id))}
                </li>
              ))}
            </ul>
          ) : null}
          {comeback.length > 0 ? (
            <>
              <h3 className="text-md font-semibold text-ink">{t("plan.pause.comeback")}</h3>
              <ul className="flex flex-col gap-2">
                {comeback.map((c) => (
                  <li key={c.id} className="rounded-control border border-line px-3 py-2 text-md text-ink">
                    {changeText(c, byId.get(c.id))}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
      {saving.error}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void apply()} disabled={moved === 0 || saving.busy}>
          {t("plan.adapt.apply")}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t("plan.adapt.cancel")}
        </Button>
      </div>
    </Card>
  );
}
