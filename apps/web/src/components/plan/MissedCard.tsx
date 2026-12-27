"use client";

import { useEffect, useState } from "react";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import type { AdaptChange } from "@wydolni/core/plan-adapt";
import { missedSuggestion, type MissedSuggestion } from "@wydolni/core/week-missed";
import { isFromCoach, planDayLine, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useSave } from "@/components/ui/useSave";
import { toAdaptDay } from "./adapt";
import { repos } from "./data";
import { dayLabel } from "./format";
import { SectionTitle } from "./ui";
import { useApplyChanges } from "./useApplyChanges";

/** The day of the last answer, on this device only: sessions missed before it are never raised again. */
const ANSWERED_KEY = "wydolni.missed.answered";

function readAnswered(): string | null {
  try {
    return window.localStorage.getItem(ANSWERED_KEY);
  } catch {
    return null;
  }
}

function writeAnswered(day: string | null) {
  try {
    if (day === null) window.localStorage.removeItem(ANSWERED_KEY);
    else window.localStorage.setItem(ANSWERED_KEY, day);
  } catch {
    // no browser storage: the card hides until the next visit
  }
}

interface MissedData {
  rows: PlanDayRow[];
  doneDates: string[];
  busyDates: string[];
  raceDates: string[];
}

async function load(today: string): Promise<MissedData> {
  const { plan, races } = repos();
  const monday = startOfWeek(today);
  const [rows, doneDates, executed, raceRows] = await Promise.all([plan.listRange(monday, addDays(today, 14)), plan.runDates(monday, today), plan.executed(monday, today), races.list()]);
  return { rows, doneDates, busyDates: executed.map((e) => e.date), raceDates: raceRows.filter((r) => r.status !== "dns").map((r) => r.race_date) };
}

const dayText = (date: string, today: string) => (date === today ? t("plan.missed.today") : dayLabel(date));

/** The sentence under the title. A coach's session is never moved from here, so the athlete gets a topic for the coach instead. */
export function missedText(s: MissedSuggestion, today: string, fromCoach: boolean): string {
  const day = dayLabel(s.date);
  if (s.toDate === null) return t(s.raceWeek ? "plan.missed.race" : "plan.missed.none", { day });
  return t(fromCoach ? "plan.missed.coach" : "plan.missed.move", { day, to: dayText(s.toDate, today) });
}

/**
 * A session of this week that passed without an entry: the nearest sensible free day with one tap to move it, or leave
 * it. One question at a time, and every answer settles all earlier sessions. Nothing changes in the plan by itself.
 * `notToday`: the same screen advises rest or an easier day, so the card looks for a day from tomorrow. `onVisible` lets the panel home keep the other plan proposal back while this one is open.
 */
export function MissedCard({
  today,
  notToday = false,
  onApplied,
  onVisible,
}: {
  today: string;
  notToday?: boolean;
  onApplied: () => void;
  onVisible?: (visible: boolean) => void;
}) {
  const [data, setData] = useState<MissedData | null>(null);
  const [answeredOn, setAnsweredOn] = useState<string | null>(null);
  const [moved, setMoved] = useState<{ before: PlanDayRow; to: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const saving = useApplyChanges(refresh);
  const other = useSave();

  useEffect(() => {
    let alive = true;
    void load(today).then((d) => {
      if (!alive) return;
      setAnsweredOn(readAnswered());
      setData(d);
    });
    return () => {
      alive = false;
    };
  }, [today, version]);

  const suggestion = data ? missedSuggestion(data.rows.map(toAdaptDay), { ...data, today, notToday, answeredOn }) : null;
  const row = suggestion ? data?.rows.find((r) => r.id === suggestion.id) : undefined;
  const visible = Boolean(suggestion && row);

  useEffect(() => {
    onVisible?.(visible);
  }, [visible, onVisible]);

  function answer(day: string | null) {
    writeAnswered(day);
    setAnsweredOn(day);
  }

  async function move(change: AdaptChange & { action: "move" }, before: PlanDayRow) {
    if (!data || (await saving.apply([change], data.rows)) === null) return;
    setMoved({ before, to: change.toDate });
    setMessage(t("plan.missed.moved", { to: dayText(change.toDate, today) }));
    answer(today);
    refresh();
    onApplied();
  }

  async function undo() {
    if (!moved) return;
    const ok = await other.run(async () => {
      // Only the athlete's own move is undone: a day changed since then stays as it is.
      const now = (await repos().plan.listRange(moved.to, moved.to)).find((r) => r.id === moved.before.id);
      if (!now) throw new Error("PLAN_DAY_CHANGED");
      await repos().plan.update(now.id, { day: moved.before.day, athlete_note: moved.before.athlete_note }, now);
    });
    if (!ok) return;
    setMoved(null);
    setMessage(t("plan.adapt.movedUndone"));
    refresh();
    onApplied();
  }

  async function markDone(id: string) {
    if (!(await other.run(() => repos().plan.setStatus(id, "done")))) return;
    setMessage(t("plan.missed.doneSaved"));
    refresh();
    onApplied();
  }

  const error = other.error ? (
    <p role="alert" className="text-sm text-bad">
      {t("plan.adapt.applyError")}
    </p>
  ) : null;

  if (!suggestion || !row) {
    return message ? (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-md text-ok" role="status">
          {message}
        </p>
        {moved ? (
          <Button variant="ghost" size="sm" onClick={() => void undo()} disabled={other.busy}>
            {t("plan.adapt.movedUndo")}
          </Button>
        ) : null}
        {error}
      </div>
    ) : null;
  }

  const { id, date, toDate } = suggestion;
  const fromCoach = isFromCoach(row);
  const canMove = toDate !== null && !fromCoach;
  const busy = saving.busy || other.busy;
  return (
    <Card className="flex flex-col gap-3" data-testid="missed-session">
      <SectionTitle>{planDayLine(row)}</SectionTitle>
      <p className="max-w-prose text-md text-ink">{missedText(suggestion, today, fromCoach)}</p>
      {saving.error}
      {error}
      <div className="flex flex-wrap gap-2">
        {canMove ? (
          <Button variant="secondary" size="sm" onClick={() => void move({ id, date, action: "move", toDate, reason: "missedMove" }, row)} disabled={busy}>
            {t("plan.missed.moveTo", { to: dayText(toDate, today) })}
          </Button>
        ) : null}
        <Button variant={canMove ? "ghost" : "secondary"} size="sm" onClick={() => answer(today)} disabled={busy}>
          {t(canMove ? "plan.missed.leave" : "plan.missed.ok")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => void markDone(id)} disabled={busy}>
          {t("plan.missed.wasDone")}
        </Button>
      </div>
    </Card>
  );
}
