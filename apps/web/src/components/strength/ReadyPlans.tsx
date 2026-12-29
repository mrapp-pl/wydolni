"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, isIsoDate } from "@wydolni/core/calendar";
import {
  DEFAULT_READY_WEEKDAYS,
  placeReadySessions,
  scheduleReadyPlan,
  weekdaysFit,
  type ReadySkip,
  type ScheduledReadySession,
} from "@wydolni/core/strength-ready-days";
import { readyPlan, readyPlanFor, readySessionMinutes, type ReadyPlan, type ReadyPlanChoice } from "@wydolni/core/strength-ready-plans";
import { formatPrescription } from "@wydolni/core/strength-notation";
import { saveWholePlan, undoWholePlan } from "@wydolni/data/strength-whole-plan";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { dayLabel, dayMonth, daySpan } from "@/components/plan/format";
import { Loading } from "@/components/plan/ui";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { SaveError } from "@/components/ui/SaveError";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { SegmentedRadio } from "@/components/ui/SegmentedRadio";
import { Select } from "@/components/ui/Select";
import { useSave } from "@/components/ui/useSave";
import { strengthRepo } from "./data";
import { freeTitle, loadReadyPlansData, noteText, READY_START_LIMIT_DAYS, toWholePlan, type ReadyPlansData } from "./readyPlanSave";
import { StrengthModuleGate } from "./StrengthModuleHint";

/** Ready strength plans: three short answers, a preview with days, and an ordinary own plan after "Zacznij ten plan". */
export function ReadyPlans() {
  const { data, today, error, reload } = useLocalData(loadReadyPlansData);
  return (
    <StrengthModuleGate>
      {data === null || today === null ? (
        <Card><Loading text={t("strength.ready.loading")} error={error} onRetry={reload} /></Card>
      ) : (
        <ReadyPlanPicker data={data} today={today} reload={reload} />
      )}
    </StrengthModuleGate>
  );
}

type Outcome = { kind: "saved"; id: string; title: string; first: string | null } | { kind: "undone" } | { kind: "logged"; id: string };

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

function ReadyPlanPicker({ data, today, reload }: { data: ReadyPlansData; today: string; reload: () => void }) {
  const [choice, setChoice] = useState<ReadyPlanChoice>({ place: "home", level: "new", season: false });
  const [ownDays, setOwnDays] = useState(false);
  const [weekdays, setWeekdays] = useState<readonly [number, number]>(DEFAULT_READY_WEEKDAYS);
  const [startText, setStartText] = useState(today);
  const [together, setTogether] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const saving = useSave();

  // A plan with undated sessions has no last day, so there is no "after it".
  const lastDays = data.running.map((r) => r.lastDay);
  const after = data.running.length > 0 && !lastDays.includes(null) ? addDays(lastDays.reduce<string>((max, d) => (d !== null && d > max ? d : max), today), 1) : null;
  const waits = after !== null && !together;
  const start = waits ? after : startText;
  const latest = addDays(today, READY_START_LIMIT_DAYS);
  const startOk = waits || (isIsoDate(startText) && startText >= today && startText <= latest);
  const daysOk = !ownDays || weekdaysFit(weekdays[0], weekdays[1]);

  const plan = readyPlan(readyPlanFor(choice));
  const ready = startOk && daysOk;
  const placed = ready
    ? placeReadySessions({ start, weeks: plan.weeks, runs: data.runs, races: data.races, weekdays: ownDays ? weekdays : null, taken: data.taken })
    : null;
  const sessions = placed ? scheduleReadyPlan(plan, placed.days) : [];
  const name = t(`strength.ready.names.${plan.id}`);

  async function begin() {
    const title = freeTitle(name, data.titles);
    let id = "";
    if (!(await saving.run(async () => { id = await saveWholePlan(strengthRepo(), toWholePlan(plan, sessions, title, start, data.library)); }))) return;
    setOutcome({ kind: "saved", id, title, first: sessions[0]?.date ?? null });
  }

  async function undo(id: string) {
    let result: "removed" | "logged" = "removed";
    if (!(await saving.run(async () => { result = await undoWholePlan(strengthRepo(), id); }))) return;
    setOutcome(result === "removed" ? { kind: "undone" } : { kind: "logged", id });
    if (result === "removed") reload();
  }

  if (outcome?.kind === "saved" || outcome?.kind === "logged") {
    return <Started outcome={outcome} busy={saving.busy} error={saving.error} onUndo={undo} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <StatusLine text={outcome?.kind === "undone" ? t("strength.ready.undone") : ""} />
      <div className="grid items-start gap-4 wide:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <SectionTitle>{t("strength.ready.choose")}</SectionTitle>
          <SegmentedRadio
            label={t("strength.ready.place")}
            value={choice.place}
            options={(["home", "gym"] as const).map((v) => ({ value: v, label: t(`strength.ready.places.${v}`) }))}
            onChange={(place) => setChoice({ ...choice, place })}
          />
          <SegmentedRadio
            label={t("strength.ready.level")}
            value={choice.level}
            options={(["new", "regular"] as const).map((v) => ({ value: v, label: t(`strength.ready.levels.${v}`) }))}
            onChange={(level) => setChoice({ ...choice, level, season: level === "regular" && choice.season })}
          />
          {choice.level === "regular" ? (
            <SegmentedRadio
              label={t("strength.ready.length")}
              value={choice.season ? "season" : "build"}
              options={(["build", "season"] as const).map((v) => ({ value: v, label: t(`strength.ready.lengths.${v}`) }))}
              onChange={(v) => setChoice({ ...choice, season: v === "season" })}
            />
          ) : null}
          <div className="flex flex-col gap-3">
            <SegmentedRadio
              label={t("strength.ready.days")}
              value={ownDays ? "own" : "auto"}
              options={(["auto", "own"] as const).map((v) => ({ value: v, label: t(`strength.ready.dayModes.${v}`) }))}
              onChange={(v) => setOwnDays(v === "own")}
            />
            {ownDays ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {([0, 1] as const).map((n) => (
                  <Select
                    key={n}
                    label={t(n === 0 ? "strength.ready.dayFirst" : "strength.ready.daySecond")}
                    value={weekdays[n]}
                    error={n === 1 && !daysOk ? t("strength.ready.daysTooClose") : undefined}
                    onChange={(e) => setWeekdays(n === 0 ? [Number(e.target.value), weekdays[1]] : [weekdays[0], Number(e.target.value)])}
                  >
                    {WEEKDAYS.map((d) => <option key={d} value={d}>{t(`plan.weekday.d${d}` as MessageKey)}</option>)}
                  </Select>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">{t(data.runs.length > 0 ? "strength.ready.daysByRuns" : "strength.ready.daysDefault")}</p>
            )}
          </div>
          {data.running.length > 0 ? <ExistingPlans running={data.running} after={after} together={together} onChange={setTogether} /> : null}
          {waits ? null : (
            <Field
              type="date"
              className="sm:max-w-xs"
              label={t("strength.ready.start")}
              min={today}
              max={latest}
              value={startText}
              error={startOk ? undefined : t("strength.ready.startInvalid", { to: dayMonth(latest) })}
              onChange={(e) => setStartText(e.target.value)}
            />
          )}
        </Card>
        <Card className="flex flex-col gap-3">
          <SectionTitle size="lg" note={planMeta(plan)}>{name}</SectionTitle>
          <p className="max-w-prose text-md text-ink">{t(`strength.ready.about.${plan.id}`)}</p>
          <p className="max-w-prose text-sm text-muted">{t(plan.id === "home" ? "strength.ready.effortHome" : "strength.ready.effort")}</p>
          {plan.sessions[0]?.rows.some((r) => r.tempo !== "") ? <p className="max-w-prose text-sm text-muted">{t("strength.ready.tempo")}</p> : null}
          <p className="max-w-prose text-sm text-muted">{t("strength.ready.pain")}</p>
          <div>
            <Button loading={saving.busy} disabled={sessions.length === 0} onClick={() => void begin()}>{t("strength.ready.submit")}</Button>
          </div>
          {saving.error ? <p role="alert" className="text-md text-bad">{t("strength.ready.saveError")}</p> : null}
        </Card>
      </div>
      {placed ? <Preview plan={plan} sessions={sessions} skipped={placed.skipped} start={start} /> : null}
    </div>
  );
}

function planMeta(plan: ReadyPlan): string {
  const minutes = plan.sessions.map((s) => readySessionMinutes(s.rows));
  const [from, to] = [Math.min(...minutes), Math.max(...minutes)];
  return tp(from === to ? "strength.ready.metaSame" : "strength.ready.meta", plan.weeks, { from, to });
}

/** A line that announces itself and takes the focus, because the button that had it is gone. */
function StatusLine({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (text !== "") ref.current?.focus();
  }, [text]);
  return <p ref={ref} role="status" tabIndex={-1} className="text-md text-ink empty:hidden">{text}</p>;
}

function ExistingPlans({
  running, after, together, onChange,
}: {
  running: ReadyPlansData["running"];
  /** First day after the plans already there; null when they have no dates. */
  after: string | null;
  together: boolean;
  onChange: (together: boolean) => void;
}) {
  const many = running.length > 1;
  const title = many
    ? t("strength.ready.existingMany", { titles: running.map((r) => t("strength.ready.quoted", { title: r.title })).join(", ") })
    : t("strength.ready.existingOne", { title: running[0]?.title ?? "" });
  return (
    <div className="flex flex-col gap-3">
      <Notice tone="info" title={title}>
        <p>{t(after === null ? "strength.ready.existingBoth" : many ? "strength.ready.existingTextMany" : "strength.ready.existingText")}</p>
        {running.some((r) => r.coached) ? <p>{t("strength.ready.existingCoach")}</p> : null}
      </Notice>
      {after === null ? null : (
        <SegmentedRadio
          label={t("strength.ready.existingChoice")}
          value={together ? "both" : "after"}
          options={[
            { value: "after", label: t("strength.ready.existingChoices.after", { date: dayMonth(after) }) },
            { value: "both", label: t("strength.ready.existingChoices.both") },
          ]}
          onChange={(v) => onChange(v === "both")}
        />
      )}
    </div>
  );
}

function Preview({ plan, sessions, skipped, start }: { plan: ReadyPlan; sessions: readonly ScheduledReadySession[]; skipped: readonly ReadySkip[]; start: string }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle size="lg" note={t("strength.ready.previewNote")}>{t("strength.ready.preview")}</SectionTitle>
      {Array.from({ length: plan.weeks }, (_, i) => i + 1).map((week) => {
        const from = addDays(start, (week - 1) * 7);
        return (
          <Disclosure
            key={week}
            defaultOpen={week === 1}
            summary={
              <span className="flex flex-wrap items-center gap-2">
                {t("strength.ready.weekSpan", { week: t("strength.ready.week", { n: week }), span: daySpan(from, addDays(from, 6)) })}
                {plan.easierWeeks.includes(week) ? <Badge size="xs">{t("strength.ready.easier")}</Badge> : null}
              </span>
            }
          >
            <div className="grid gap-6 wide:grid-cols-2">
              {sessions.filter((s) => s.week === week).map((s) => <PreviewSession key={s.label} session={s} />)}
              {skipped.filter((s) => s.week === week).map((s) => (
                <p key={s.label} className="text-md text-muted">{t(`strength.ready.skipped.${s.why}`, { label: s.label })}</p>
              ))}
            </div>
          </Disclosure>
        );
      })}
    </section>
  );
}

function PreviewSession({ session }: { session: ScheduledReadySession }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-md font-semibold text-ink">
          {[t("strength.ready.session", { label: session.label }), dayLabel(session.date), t("strength.ready.minutes", { n: readySessionMinutes(session.rows) })].join(" · ")}
        </h3>
        <p className="text-sm text-muted">{[t(`strength.ready.reasons.${session.reason}`), session.lighter ? t("strength.ready.lighter") : ""].filter(Boolean).join(" ")}</p>
      </div>
      <ul className="flex flex-col divide-y divide-line">
        {session.rows.map((r) => (
          <li key={r.catalogKey} className="flex flex-col gap-0.5 py-2">
            <span className="flex flex-wrap items-center gap-2 text-md text-ink">
              {r.exercise}
              {r.optional ? <Badge size="xs">{t("strength.athlete.optional")}</Badge> : null}
            </span>
            <span className="text-sm text-muted tabular-nums">{formatPrescription(r)}</span>
            {r.notes.length > 0 ? <span className="text-sm text-muted">{noteText(r.notes)}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Started({
  outcome, busy, error, onUndo,
}: {
  outcome: Extract<Outcome, { kind: "saved" | "logged" }>;
  busy: boolean;
  error: boolean;
  onUndo: (id: string) => Promise<void>;
}) {
  const saved = outcome.kind === "saved";
  return (
    <Card className="flex flex-col gap-3">
      <StatusLine text={saved ? t("strength.ready.saved", { title: outcome.title }) : t("strength.ready.undoLogged")} />
      {saved && outcome.first !== null ? <p className="max-w-prose text-md text-muted">{t("strength.ready.savedFirst", { date: dayLabel(outcome.first) })}</p> : null}
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/app/silownia?plan=${outcome.id}`}>{t("strength.ready.savedOpen")}</ButtonLink>
        <ButtonLink href={`/app/trener/silowy?plan=${outcome.id}`} variant="secondary">{t("strength.ready.savedEdit")}</ButtonLink>
        {saved ? <Button variant="ghost" disabled={busy} onClick={() => void onUndo(outcome.id)}>{t("strength.ready.undo")}</Button> : null}
      </div>
      <SaveError show={error} />
    </Card>
  );
}
