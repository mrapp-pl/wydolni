"use client";

import { useEffect, useState } from "react";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { adaptForAvailableSessions } from "@wydolni/core/plan-adapt";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { changeText, toAdaptDay } from "./adapt";
import { useApplyChanges } from "./useApplyChanges";
import { repos } from "./data";
import { SectionTitle, Segmented } from "./ui";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/EmptyState";

const OPTIONS = [1, 2, 3] as const;

/** „Mniej treningów w tym tygodniu”: 1, 2 albo 3 treningi → podgląd zmian z uzasadnieniem; zapis dopiero po akceptacji. */
export function AvailablePanel({ today, onApplied }: { today: string; onApplied: () => void }) {
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<number>(2);
  const [rows, setRows] = useState<PlanDayRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const saving = useApplyChanges(() => setVersion((v) => v + 1));

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const monday = startOfWeek(today);
    void repos()
      .plan.listRange(monday, addDays(monday, 6))
      .then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [open, today, version]);

  const changes = rows ? adaptForAvailableSessions(rows.map(toAdaptDay), { today, sessions }) : [];
  const dropped = changes.filter((c) => c.action === "skip").length;

  async function apply() {
    if (!rows) return;
    const count = await saving.apply(changes, rows);
    if (count === null) return;
    setMessage(tp("plan.adapt.applied", count));
    setOpen(false);
    setRows(null);
    onApplied();
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {t("plan.available.open")}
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
        {t("plan.available.title")}
      </SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.available.lead")}</p>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium text-ink">{t("plan.available.count")}</span>
        <Segmented
          label={t("plan.available.count")}
          value={String(sessions)}
          options={OPTIONS.map((n) => ({ value: String(n), label: tp("plan.available.countValue", n) }))}
          onChange={(value) => setSessions(Number(value))}
        />
      </div>
      <Notice tone="info">{t("plan.available.honest")}</Notice>
      {rows ? (
        changes.length === 0 ? (
          <EmptyState icon="check" text={t("plan.available.nothing")} />
        ) : (
          <div className="flex flex-col gap-2">
            <h3 className="text-md font-semibold text-ink">{t("plan.adapt.preview")}</h3>
            <ul className="flex flex-col gap-2">
              {changes.map((c) => (
                <li key={c.id} className="rounded-control border border-line px-3 py-2 text-md text-ink">
                  {changeText(c, byId.get(c.id))}
                </li>
              ))}
            </ul>
          </div>
        )
      ) : null}
      {saving.error}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void apply()} disabled={changes.length === 0 || saving.busy}>
          {t("plan.adapt.apply")}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t("plan.adapt.cancel")}
        </Button>
      </div>
      {dropped > 0 ? <span className="sr-only">{t("plan.available.summary", { count: tp("plan.available.countValue", sessions) })}</span> : null}
    </Card>
  );
}
