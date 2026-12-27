"use client";

import { useState } from "react";
import { runWalkPlanToIcs } from "@wydolni/core/run-walk-ics";
import { DEFAULT_TRAINING_DAYS, runWalkPlan, type RunWalkSession, type RunWalkStage, type RunWalkStart } from "@wydolni/core/run-walk";
import type { PlanDayInput } from "@wydolni/data/plan";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { downloadBlob } from "../../lib/download";
import { repos } from "./data";
import { runWalkIcsLabels } from "./run-walk-ics-labels";
import { dayMonth } from "./format";
import { SectionTitle, Select } from "./ui";
import { controlClass } from "@/components/ui/control";

/** Kotwica adresu, która otwiera panel (np. z karty „Pierwszy plan” na pulpicie): `#od-zera` albo `#po-przerwie`. */
export const RUN_WALK_HASH = { zero: "#od-zera", comeback: "#po-przerwie" } as const;

// Zestawy dni bez dwóch treningów pod rząd (ISO: 1 = pon.).
const DAY_SETS: readonly (readonly number[])[] = [DEFAULT_TRAINING_DAYS, [1, 3, 5], [1, 3, 6], [1, 4, 6], [2, 4, 7], [3, 5, 7]];
const daysKey = (days: readonly number[]) => days.join("-");
const daysLabel = (days: readonly number[]) => days.map((d) => t(`plan.weekdayShort.d${d}` as MessageKey)).join(" · ");

const mainText = (s: RunWalkStage) =>
  s.walkMin > 0
    ? t("plan.runWalk.intervals", { reps: s.reps, run: s.runMin, walk: s.walkMin })
    : t("plan.runWalk.continuous", { run: s.runMin * s.reps });

/** Dzień planu z treningu marszobiegu — tytuł i opis po polsku, czas z core, bez dystansu (liczy się czas). */
export function runWalkDay(s: RunWalkSession): PlanDayInput {
  const { stage } = s;
  return {
    day: s.date,
    title: s.final
      ? t("plan.runWalk.titleFinal")
      : stage.walkMin > 0
        ? t("plan.runWalk.titleIntervals", { reps: stage.reps, run: stage.runMin, walk: stage.walkMin })
        : t("plan.runWalk.titleContinuous", { run: stage.runMin }),
    description: s.final ? t("plan.runWalk.descriptionFinal") : t("plan.runWalk.description", { main: mainText(stage) }),
    durationS: s.durationS,
    distanceKm: null,
  };
}

/** „Zacznij od zera albo po przerwie”: program marszobiegu do 30 minut biegu, zapis do planu. */
export function RunWalkPanel({ today, onSaved }: { today: string; onSaved: (start: string) => void }) {
  // Panel montuje się po wczytaniu danych w przeglądarce, więc odczyt adresu nie psuje hydratacji.
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  const linked = hash === RUN_WALK_HASH.zero ? "zero" : hash === RUN_WALK_HASH.comeback ? "break_long" : null;
  const [open, setOpen] = useState(linked !== null);
  const [start, setStart] = useState<RunWalkStart>(linked ?? "zero");
  const [days, setDays] = useState(daysKey(DEFAULT_TRAINING_DAYS));
  const [time, setTime] = useState("18:00");
  const [icsError, setIcsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saved, setSaved] = useState<{ count: number; coachKept: number; date: string } | null>(null);

  const chosenDays = DAY_SETS.find((d) => daysKey(d) === days) ?? DEFAULT_TRAINING_DAYS;
  const plan = runWalkPlan({ start, today, days: chosenDays });
  const durations = plan.sessions.map((s) => s.durationS / 60);
  const first = plan.sessions[0]!;
  const last = plan.sessions.at(-1)!;

  async function save() {
    setSaving(true);
    setSaveError(false);
    try {
      const res = await repos().plan.replacePlanned(plan.start, plan.end, plan.sessions.map(runWalkDay));
      setSaved({ count: res.added, coachKept: res.coachKept, date: dayMonth(first.date) });
      setOpen(false);
      onSaved(plan.start);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  function downloadIcs() {
    const res = runWalkPlanToIcs({ start, today, days: chosenDays, time, labels: runWalkIcsLabels(t) }, new Date());
    setIcsError(!res.ok);
    if (res.ok) downloadBlob(new Blob([res.ics], { type: "text/calendar;charset=utf-8" }), t("plans.zero5k.ics.fileName"));
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {t("plan.runWalk.open")}
        </Button>
        {saved ? (
          <p className="text-md text-ok" role="status">
            {tp("plan.runWalk.saved", saved.count, { date: saved.date })}
            {saved.coachKept > 0 ? ` ${tp("plan.generator.coachKept", saved.coachKept)}` : null}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-4" id="od-zera">
      <SectionTitle
        action={
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("plan.runWalk.close")}
          </Button>
        }
      >
        {t("plan.runWalk.title")}
      </SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.runWalk.lead")}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Select label={t("plan.runWalk.start")} value={start} onChange={(e) => setStart(e.target.value as RunWalkStart)}>
          <option value="zero">{t("plan.runWalk.startZero")}</option>
          <option value="break_long">{t("plan.runWalk.startLong")}</option>
          <option value="break_short">{t("plan.runWalk.startShort")}</option>
        </Select>
        <Select label={t("plan.runWalk.days")} value={days} onChange={(e) => setDays(e.target.value)}>
          {DAY_SETS.map((d) => (
            <option key={daysKey(d)} value={daysKey(d)}>
              {daysLabel(d)}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-md font-semibold text-ink">
          {t("plan.runWalk.preview", {
            weeks: tp("plan.generator.weeks", plan.weeks),
            from: dayMonth(plan.start),
            to: dayMonth(plan.end),
            min: Math.min(...durations),
            max: Math.max(...durations),
          })}
        </h3>
        <ul className="flex flex-col gap-1 text-md text-ink">
          <li>{t("plan.runWalk.firstWeek", { text: mainText(first.stage) })}</li>
          <li>{t("plan.runWalk.lastWeek", { text: mainText(last.stage) })}</li>
        </ul>
      </div>

      <HealthDisclaimer kind="general" />

      <p className="text-sm text-muted">{t("plan.runWalk.replaceNote", { from: dayMonth(plan.start), to: dayMonth(plan.end) })}</p>
      <div>
        <Button onClick={() => void save()} loading={saving}>
          {t("plan.runWalk.save")}
        </Button>
      </div>
      {saveError ? <Notice tone="bad">{t("plan.generator.saveError")}</Notice> : null}
      <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="run-walk-ics-time" className="text-sm font-medium text-ink">
            {t("plan.runWalk.icsTime")}
          </label>
          <input
            id="run-walk-ics-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={controlClass()}
          />
        </div>
        <Button variant="secondary" onClick={downloadIcs}>
          {t("plan.runWalk.icsDownload")}
        </Button>
      </div>
      <p className="text-sm text-muted">{t("plan.runWalk.icsHint")}</p>
      {icsError ? (
        <p role="alert" className="text-md text-bad">
          {t("plans.zero5k.ics.badTime")}
        </p>
      ) : null}
    </Card>
  );
}
