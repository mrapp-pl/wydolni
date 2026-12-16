"use client";

import { useState, type FormEvent } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { dayRange } from "@wydolni/core/local-day";
import { RECOVERY_DEFAULTS } from "@wydolni/core/recovery";
import { parseSleepHours } from "@wydolni/core/sleep-hours";
import type { WellnessValues } from "@wydolni/data/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { SaveError } from "@/components/ui/SaveError";
import { useSave } from "@/components/ui/useSave";
import { Field } from "@/components/ui/Field";
import { checkNumber, dayLabel, fmt, fmtSigned, toField } from "./format";
import type { DayData, DayModel, Repos } from "./model";
import { Notice } from "@/components/ui/Notice";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { stepsWeekView } from "@wydolni/core/habits";
import { addDays } from "@wydolni/core/calendar";

type Props = { data: DayData; model: DayModel; repos: Repos; onSaved: () => void };

// Zakresy jak w ograniczeniach tabeli wellness_days.
const FIELDS = {
  weight: { min: 25, max: 300 },
  steps: { min: 0, max: 100_000 },
  sleep: { min: 0, max: 24 },
  rhr: { min: 20, max: 150 },
  hrv: { min: 1, max: 500 },
  readiness: { min: 1, max: 10 },
} as const;
type Key = keyof typeof FIELDS;

/** The closed "Waga i regeneracja" row: what is already logged for the day, plus the number of recovery signals (they must not hide in the fold). */
export function wellnessSummary(row: Pick<DayData["wellness"][number], "weight_kg" | "sleep_minutes"> | undefined, signals: number): string {
  const parts = [
    typeof row?.weight_kg === "number" ? `${fmt(row.weight_kg)} kg` : null,
    typeof row?.sleep_minutes === "number" ? t("nutrition.wellness.summarySleep", { h: fmt(row.sleep_minutes / 60) }) : null,
    signals > 0 ? t("nutrition.wellness.summarySignals", { count: signals }) : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : t("nutrition.wellness.summaryNone");
}

export function WellnessCard({ data, model, repos, onSaved }: Props) {
  const row = data.wellness.find((w) => w.day === data.day);
  // The 7 days before the viewed day (#2238), through the same core view as the Today steps card.
  const stepsAverage = stepsWeekView(data.wellness, addDays(data.day, -1), null).average;
  const [values, setValues] = useState<Record<Key, string>>({
    weight: toField(row?.weight_kg),
    steps: row?.steps !== null && row?.steps !== undefined ? String(row.steps) : "",
    sleep: toField(row?.sleep_minutes !== null && row?.sleep_minutes !== undefined ? row.sleep_minutes / 60 : null),
    rhr: toField(row?.resting_hr, 0),
    hrv: toField(row?.hrv_ms),
    readiness: toField(row?.readiness, 0),
  });
  const [loaded, setLoaded] = useState(values);
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const saving = useSave();

  const checks = Object.fromEntries(
    (Object.keys(FIELDS) as Key[]).map((k) => [k, checkNumber(values[k], FIELDS[k].min, FIELDS[k].max)]),
  ) as Record<Key, ReturnType<typeof checkNumber>>;
  // Sleep accepts "7,5", "7:30", "7h30", "450 min" (core), unlike the plain numeric fields.
  const sleepText = values.sleep.trim();
  const sleepHours = parseSleepHours(sleepText);
  const sleepError = sleepText !== "" && sleepHours === null;
  const error = (k: Key) =>
    k === "sleep"
      ? submitted && sleepError
        ? t("nutrition.errors.sleep")
        : undefined
      : submitted && checks[k].error
      ? checks[k].error === "range"
        ? t("nutrition.errors.range", { min: FIELDS[k].min, max: FIELDS[k].max })
        : t("nutrition.errors.number")
      : undefined;

  async function save(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    setStatus(null);
    if (sleepError || Object.entries(checks).some(([k, c]) => k !== "sleep" && c.error)) return;
    const round = (v: number | null) => (v === null ? null : Math.round(v));
    // Only edited fields are written: the form shows rounded numbers (437 min of sleep as "7,3"), so writing all of them
    // back would change imported values the user never touched.
    const edited = (k: Key) => values[k] !== loaded[k];
    const patch: WellnessValues = {
      ...(edited("weight") ? { weight_kg: checks.weight.value } : {}),
      ...(edited("steps") ? { steps: round(checks.steps.value) } : {}),
      ...(edited("sleep") ? { sleep_minutes: sleepHours === null ? null : Math.round(sleepHours * 60) } : {}),
      ...(edited("rhr") ? { resting_hr: round(checks.rhr.value) } : {}),
      ...(edited("hrv") ? { hrv_ms: checks.hrv.value } : {}),
      ...(edited("readiness") ? { readiness: round(checks.readiness.value) } : {}),
    };
    const saved = Object.keys(patch).length === 0 || (await saving.run(() => repos.wellness.saveDay(data.day, patch)));
    if (!saved) return;
    setLoaded(values);
    setSubmitted(false);
    setStatus(t("nutrition.saved"));
    onSaved();
  }

  const set = (k: Key) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const { trend, recovery, baseline } = model;
  const byDay = new Map(trend.points.map((p) => [p.day, p.kg]));
  const baselineParts = [
    baseline.rhr !== undefined ? t("nutrition.wellness.baselineRhr", { value: baseline.rhr }) : null,
    baseline.hrv !== undefined ? t("nutrition.wellness.baselineHrv", { value: baseline.hrv }) : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4" noValidate>
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
          <Field id="waga" label={t("nutrition.wellness.weight")} inputMode="decimal" numeric value={values.weight} onChange={set("weight")} error={error("weight")} />
          <Field label={t("nutrition.wellness.steps")} inputMode="numeric" numeric value={values.steps} onChange={set("steps")} error={error("steps")} />
          <Field id="sen" label={t("nutrition.wellness.sleep")} inputMode="text" numeric value={values.sleep} onChange={set("sleep")} error={error("sleep")} />
          <Field label={t("nutrition.wellness.rhr")} inputMode="numeric" numeric value={values.rhr} onChange={set("rhr")} error={error("rhr")} />
          <Field label={t("nutrition.wellness.hrv")} inputMode="decimal" numeric value={values.hrv} onChange={set("hrv")} error={error("hrv")} />
          <Field label={t("nutrition.wellness.readiness")} inputMode="numeric" numeric enterKeyHint="done" value={values.readiness} onChange={set("readiness")} error={error("readiness")} />
        </div>
        {stepsAverage !== null ? <p className="text-sm text-muted">{t("nutrition.wellness.stepsAverage", { value: fmt(stepsAverage, 0) })}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          {/* Główna akcja ekranu żywienia to „Dodaj posiłek”; zapis dnia jest drugorzędny. */}
          <Button type="submit" variant="secondary" size="sm" disabled={saving.busy}>
            {t("nutrition.wellness.save")}
          </Button>
          {status ? (
            <span role="status" className="text-sm text-ok">
              {status}
            </span>
          ) : null}
          <SaveError show={saving.error} />
        </div>
      </form>

      <section className="flex flex-col gap-2 border-t border-line pt-4" aria-labelledby="recovery-title">
        <h3 id="recovery-title" className="text-md font-semibold text-ink">
          {t("nutrition.wellness.flags")}
        </h3>
        {!recovery ? (
          <p className="text-sm text-muted">{t("nutrition.wellness.noEntry")}</p>
        ) : recovery.flags.length === 0 ? (
          <Notice tone="ok">{t("nutrition.wellness.noFlags")}</Notice>
        ) : (
          <Notice tone="warn">
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {recovery.flags.map((f) => (
                <li key={f.code}>
                  {f.code === "READINESS_LOW" && typeof row?.readiness === "number"
                    ? t("nutrition.wellness.readinessLow", { value: row.readiness, min: RECOVERY_DEFAULTS.readinessMin / 10 })
                    : f.message}
                </li>
              ))}
            </ul>
            <p className="mt-2 font-semibold">{t("nutrition.wellness.suggestEasy")}</p>
          </Notice>
        )}
        <p className="text-sm text-muted">
          {baselineParts.length > 0 ? t("nutrition.wellness.baseline", { value: baselineParts.join(", ") }) : t("nutrition.wellness.baselineMissing")}
        </p>
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-4" aria-labelledby="trend-title">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 id="trend-title" className="text-md font-semibold text-ink">
            {t("nutrition.wellness.trend")}
          </h3>
          {trend.average !== null ? (
            <span className="font-numeric text-sm text-muted">
              {[
                t("nutrition.wellness.average", { value: fmt(trend.average) }),
                trend.changeKg !== null ? t("nutrition.wellness.change", { value: fmtSigned(trend.changeKg) }) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ) : null}
        </div>
        {trend.points.length === 0 ? (
          <EmptyState icon="trends" text={t("nutrition.wellness.trendEmpty")} />
        ) : (
          <ol className="grid grid-cols-7 gap-1">
            {dayRange(data.day, 7).map((d) => {
              const kg = byDay.get(d);
              return (
                <li key={d} className="flex flex-col items-center gap-0.5 px-0.5 py-2 text-center">
                  <span className="text-sm text-muted">{dayLabel(d, { weekday: "short" })}</span>
                  <span className={["font-numeric text-md", kg !== undefined ? "font-semibold text-ink" : "text-muted"].join(" ")}>
                    {kg !== undefined ? fmt(kg) : "–"}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {trend.lossTooFast ? (
          <Notice tone="warn">
            {t("nutrition.wellness.lossTooFast")}
          </Notice>
        ) : null}
      </section>

      <p className="text-sm text-muted">{t("nutrition.wellness.note")}</p>
    </div>
  );
}
