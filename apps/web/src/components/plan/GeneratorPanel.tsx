"use client";

import { useEffect, useRef, useState } from "react";
import type { Level } from "@wydolni/core/catalog";
import { blockLink, parseBlockHash } from "@wydolni/core/block-link";
import { blockPeakKm, generateBlock, MIN_BASE_KM, type GeneratedBlock } from "@wydolni/core/generator";
import { generateLevelPlan, levelKind, missingRaces, type LevelPlan, type RunningDays } from "@wydolni/core/level-plan";
import { raceTimeFor } from "@wydolni/core/plan-levels";
import { formatPlanPaces } from "@wydolni/core/plan-paces";
import { dayHrLimit, formatKm, formatWorkKm, usualWeeklyKm } from "@wydolni/core/plan-week";
import { addDays, isIsoDate, nextMonday } from "@wydolni/core/calendar";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { catalogCodeFromId, leftoverRaceDays, type PlanDayInput, type PlanDayRow } from "@wydolni/data/plan";
import { raceKm, type RaceRow } from "@wydolni/data/races";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { type Athlete, repos } from "./data";
import { dayMonth, parseDecimal, parseTime } from "./format";
import { LevelPlanPreview } from "./LevelPlanPreview";
import { DISTANCE_CHOICES } from "./race-logic";
import { Badge, Checkbox, Segmented, SectionTitle, Select } from "./ui";
import { Notice } from "@/components/ui/Notice";

function blockToDays(block: GeneratedBlock, athlete: Athlete, raceId: string): PlanDayInput[] {
  return block.days.map((d) => ({
    day: d.date,
    unit: d.kind === "race" ? null : (d.unit ?? null),
    title: d.title,
    description: d.description,
    distanceKm: d.distanceKm,
    intensity: formatWorkKm(d.workKm) || null,
    hrLimit: d.kind === "race" ? null : dayHrLimit(d.unit, athlete.zones.hr?.zones),
    phase: d.phase,
    raceId: d.kind === "race" ? (d.raceId ?? raceId) : null,
  }));
}

/** Days of a level-based plan: the paces are saved with each day, so they stay as shown in the preview. */
function levelPlanToDays(plan: LevelPlan, athlete: Athlete, raceId: string): PlanDayInput[] {
  return plan.days.map((d) => {
    const race = d.kind === "race";
    const intensity = race ? null : formatPlanPaces(d.workKm, d.paces) || null;
    return {
      day: d.date,
      unit: race ? null : (d.unit ?? null),
      title: d.title,
      description: d.description,
      distanceKm: d.distanceKm,
      intensity,
      hrLimit: race ? null : dayHrLimit(d.unit, athlete.zones.hr?.zones, intensity),
      phase: d.phase,
      raceId: race ? (d.raceId ?? raceId) : null,
    };
  });
}

/** Select value for a race that is not in the calendar yet. */
const NEW_RACE = "new";
type NewDistance = "k5" | "k10" | "hm";
type ResultDistance = NewDistance | "marathon";
const NEW_DISTANCES: readonly NewDistance[] = ["k5", "k10", "hm"];
const RESULT_DISTANCES: readonly ResultDistance[] = ["k5", "k10", "hm", "marathon"];
/** Examples in hints and errors, not paces of anybody. */
const timeExample = (km: number) => (km <= 7 ? "25:00" : km <= 16 ? "50:00" : km <= 30 ? "1:45:00" : "3:50:00");

export { blockLink };

/** „Zaplanuj blok pod start”: podgląd tygodni (faza, km, naruszenia) i zapis do planu. */
export function GeneratorPanel({
  athlete,
  races,
  today,
  onSaved,
}: {
  athlete: Athlete;
  races: RaceRow[];
  today: string;
  onSaved: (start: string) => void;
}) {
  const targets = races.filter((r) => r.race_date > today && r.status === "planned");
  // Link „Zaplanuj blok” z karty startu: /app/plan#blok-<id startu> otwiera generator od razu, z tym startem.
  // Panel montuje się dopiero po wczytaniu danych w przeglądarce, więc odczyt adresu nie psuje hydratacji.
  const linked = typeof window !== "undefined" ? parseBlockHash(window.location.hash) : null;
  const defaultRace = targets.find((r) => r.id === linked) ?? targets.find((r) => r.priority === "A") ?? targets[0];
  const [open, setOpen] = useState(linked !== null);
  const [raceId, setRaceId] = useState(defaultRace?.id ?? NEW_RACE);
  const [newDistance, setNewDistance] = useState<NewDistance>("hm");
  const [newDate, setNewDate] = useState("");
  // target typed here, per race; until then the goal saved with the race
  const [typedTargets, setTypedTargets] = useState<Record<string, string>>({});
  const [resultDistance, setResultDistance] = useState<ResultDistance | "">("");
  const [resultText, setResultText] = useState("");
  // km typed here; until then the usual week from the journal
  const [typedKm, setTypedKm] = useState<string | null>(null);
  const [journalKm, setJournalKm] = useState<number | null>(null);
  const [days, setDays] = useState<`${RunningDays}`>("5");
  const [level, setLevel] = useState<Level>(athlete.level);
  const [calmer, setCalmer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saved, setSaved] = useState<{ added: number; coachKept: number } | null>(null);
  // race added by a save that failed later, so a second try does not add it again
  const addedRace = useRef<{ key: string; id: string } | null>(null);

  // Plan days of the last week (its units are not repeated right away) and to come: a race moved to an earlier date leaves days of its old plan after the new one.
  const [planned, setPlanned] = useState<PlanDayRow[]>([]);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const { plan: planRepo } = repos();
    planRepo.listRange(addDays(today, -7), addDays(today, 2 * 366)).then((rows) => alive && setPlanned(rows), () => undefined);
    planRepo.executed(addDays(today, -35), today).then((done) => alive && setJournalKm(usualWeeklyKm(done, today)), () => undefined);
    return () => {
      alive = false;
    };
  }, [open, today]);

  const race = raceId === NEW_RACE ? null : (targets.find((r) => r.id === raceId) ?? defaultRace ?? null);
  const isNew = race === null;
  const newDateOk = isIsoDate(newDate) && newDate > today;
  const km = race ? raceKm(race) : DISTANCE_CHOICES[newDistance];
  const date = race ? race.race_date : newDateOk ? newDate : null;
  const name = race ? race.name : t(`races.distances.${newDistance}`);
  const fromJournal = journalKm !== null && journalKm >= MIN_BASE_KM && journalKm <= 150 ? String(journalKm) : "";
  const baseKm = typedKm ?? fromJournal;
  const base = parseDecimal(baseKm);
  const baseOk = base !== null && base >= MIN_BASE_KM && base <= 150;

  // 5 km to the half marathon: plan by the runner's level; marathon and longer keep the block with levels A–C
  const byLevel = levelKind(km) !== null;
  const targetKey = race?.id ?? `${NEW_RACE}-${newDistance}`;
  const targetText = typedTargets[targetKey] ?? (race?.goal_time_s ? formatDuration(race.goal_time_s) : "");
  const targetS = raceTimeFor(km, parseTime(targetText));
  const targetBad = targetText.trim() !== "" && targetS === null;
  const resultKm = resultDistance === "" ? null : DISTANCE_CHOICES[resultDistance];
  const resultS = resultKm === null ? null : raceTimeFor(resultKm, parseTime(resultText));
  const resultBad = resultKm !== null && resultText.trim() !== "" && resultS === null;
  const threshold = athlete.zones.threshold;

  const others = targets
    .filter((r) => r.id !== race?.id)
    .map((r) => ({ date: r.race_date, distanceKm: raceKm(r), name: r.name, priority: r.priority, id: r.id }));
  const start = nextMonday(today);
  const lastUnits = planned
    .filter((d) => d.day >= addDays(start, -7) && d.day < start && d.status !== "skipped")
    .flatMap((d) => catalogCodeFromId(d.catalog_unit_id) ?? []);
  const input =
    date !== null && baseOk
      ? {
          race: { date, distanceKm: km, name, priority: race?.priority ?? ("A" as const), ...(race ? { id: race.id } : {}) },
          today,
          baseWeeklyKm: base,
          ...(calmer ? { calmer: true } : {}),
          otherRaces: others,
          lastUnits,
        }
      : null;
  const plan =
    input && byLevel && !targetBad && !resultBad
      ? generateLevelPlan({
          ...input,
          daysPerWeek: Number(days) as RunningDays,
          targetSeconds: targetS,
          result: resultKm !== null && resultS !== null ? { distanceKm: resultKm, seconds: resultS } : null,
          profile: {
            fitnessIndex: athlete.zones.fitnessIndex ?? null,
            t10k: athlete.zones.t10k,
            labThresholdPace: threshold?.source === "lab" ? threshold.pace.fast : null,
          },
        })
      : null;
  const block =
    input && !byLevel
      ? generateBlock({
          ...input,
          level,
          daysPerWeek: Math.min(6, Math.max(4, Number(days))) as 4 | 5 | 6,
          ...(athlete.zones.t10k ? { t10k: athlete.zones.t10k } : {}),
        })
      : null;
  const shown = plan ?? block;
  const leftover = shown && race ? leftoverRaceDays(planned, race.id, shown.end) : null;
  const raceGoalStays = plan && race?.goal_time_s && targetS !== null && targetS !== race.goal_time_s ? race.goal_time_s : null;
  // days right after the new plan make one range in the note
  const joined = shown !== null && leftover !== null && leftover.from === addDays(shown.end, 1);
  // races in this time that the plan has no day for, each with the reason
  const missing = shown ? missingRaces(shown, others) : [];
  const otherInBlock = shown ? others.some((r) => r.date >= shown.start && r.date <= shown.end && !missing.some((m) => m.race === r)) : false;
  const dayOptions = (byLevel ? (["3", "4", "5", "6", "7"] as const) : (["4", "5", "6"] as const)).map((value) => ({ value, label: value }));

  async function save() {
    if (!shown || shown.days.length === 0 || saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      let id = race?.id;
      if (!id) {
        const key = `${newDistance} ${shown.raceDate}`;
        if (addedRace.current?.key !== key) {
          const row = await repos().races.add({ name, raceDate: shown.raceDate, distanceKm: km, priority: "A", goalTimeS: targetS });
          addedRace.current = { key, id: row.id };
        }
        id = addedRace.current.id;
      } else if (plan && targetS !== null && !race?.goal_time_s) {
        await repos().races.update(id, { goal_time_s: targetS });
      }
      const rows = plan ? levelPlanToDays(plan, athlete, id) : blockToDays(block!, athlete, id);
      const { plan: planRepo } = repos();
      const { added, coachKept } = await planRepo.replacePlanned(shown.start, shown.end, rows);
      const rest = leftover ? await planRepo.replacePlanned(leftover.from, leftover.to, []) : null;
      setSaved({ added, coachKept: coachKept + (rest?.coachKept ?? 0) });
    } catch {
      setSaveError(true);
      return;
    } finally {
      setSaving(false);
    }
    setOpen(false);
    onSaved(shown.start);
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{t("plan.generator.open")}</Button>
        {saved !== null ? (
          <p className="text-md text-ok" role="status">
            {tp("plan.generator.saved", saved.added)}
            {saved.coachKept > 0 ? ` ${tp("plan.generator.coachKept", saved.coachKept)}` : null}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        action={
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("plan.generator.close")}
          </Button>
        }
      >
        {t("plan.generator.title")}
      </SectionTitle>
      <p className="max-w-prose text-md text-muted">{t(byLevel ? "plan.generator.leadLevel" : "plan.generator.lead")}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t("plan.generator.race")} value={race?.id ?? NEW_RACE} onChange={(e) => setRaceId(e.target.value)}>
          {targets.map((r) => (
            <option key={r.id} value={r.id}>
              {r.priority} · {r.name} · {dayMonth(r.race_date)} {r.race_date.slice(0, 4)}
            </option>
          ))}
          <option value={NEW_RACE}>{t("plan.generator.otherRace")}</option>
        </Select>
        {isNew ? (
          <>
            <Select label={t("plan.generator.distance")} value={newDistance} onChange={(e) => setNewDistance(e.target.value as NewDistance)}>
              {NEW_DISTANCES.map((d) => (
                <option key={d} value={d}>
                  {t(`races.distances.${d}`)}
                </option>
              ))}
            </Select>
            <Field
              label={t("plan.generator.date")}
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              error={newDate !== "" && !newDateOk ? t("plan.generator.datePast") : undefined}
            />
          </>
        ) : null}
        {byLevel ? (
          <>
            <Field
              label={t("plan.generator.target")}
              hint={
                targetS !== null
                  ? t("plan.generator.racePace", { pace: formatPace(targetS / km) })
                  : targetBad
                    ? undefined
                    : t("plan.generator.targetHint", { example: timeExample(km) })
              }
              numeric
              value={targetText}
              onChange={(e) => setTypedTargets((all) => ({ ...all, [targetKey]: e.target.value }))}
              error={targetBad ? t("plan.generator.timeError", { example: timeExample(km) }) : undefined}
            />
            <Select
              label={t("plan.generator.resultDistance")}
              value={resultDistance}
              onChange={(e) => setResultDistance(e.target.value as ResultDistance | "")}
            >
              <option value="">{t("plan.generator.resultNone")}</option>
              {RESULT_DISTANCES.map((d) => (
                <option key={d} value={d}>
                  {t(`races.distances.${d}`)}
                </option>
              ))}
            </Select>
            {resultKm !== null ? (
              <Field
                label={t("plan.generator.resultTime")}
                hint={resultBad ? undefined : t("plan.generator.targetHint", { example: timeExample(resultKm) })}
                numeric
                value={resultText}
                onChange={(e) => setResultText(e.target.value)}
                error={resultBad ? t("plan.generator.timeError", { example: timeExample(resultKm) }) : undefined}
              />
            ) : null}
          </>
        ) : (
          <Select label={t("plan.generator.level")} value={level} onChange={(e) => setLevel(e.target.value as Level)}>
            <option value="A">{t("plan.profile.levelA")}</option>
            <option value="B">{t("plan.profile.levelB")}</option>
            <option value="C">{t("plan.profile.levelC")}</option>
          </Select>
        )}
        <Field
          label={t("plan.generator.baseKm")}
          hint={t(typedKm === null && fromJournal !== "" ? "plan.generator.baseKmFromJournal" : "plan.generator.baseKmHint")}
          inputMode="decimal"
          numeric
          value={baseKm}
          onChange={(e) => setTypedKm(e.target.value)}
          error={baseKm !== "" && !baseOk ? t("plan.generator.baseKmError", { min: MIN_BASE_KM }) : undefined}
        />
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-ink">{t("plan.generator.days")}</span>
          <Segmented
            label={t("plan.generator.days")}
            value={byLevel ? days : days === "3" ? "4" : days === "7" ? "6" : days}
            options={dayOptions}
            onChange={setDays}
          />
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <Checkbox label={t("plan.generator.calmer")} checked={calmer} onChange={(e) => setCalmer(e.target.checked)} aria-describedby="calmer-hint" />
          <p id="calmer-hint" className="text-sm text-muted">
            {t("plan.generator.calmerHint")}
          </p>
        </div>
      </div>

      {input && byLevel && !plan && !targetBad && !resultBad ? <p className="text-md text-ink">{t("plan.generator.needForm")}</p> : null}
      {shown && shown.weeks.length === 0 ? <Notice tone="warn">{t("plan.generator.tooClose")}</Notice> : null}
      {shown && shown.weeks.length > 0 ? (
        <div className="flex flex-col gap-3">
          {plan ? <LevelPlanPreview plan={plan} /> : null}
          {block ? <BlockPreview block={block} /> : null}
          {otherInBlock ? <p className="text-md text-ink">{t("plan.generator.otherRaces")}</p> : null}
          {missing.length > 0 ? (
            <Notice tone="warn">
              {missing.map(({ race: r, reason }) => (
                <p key={r.id}>{t(`plan.generator.missingRace.${reason}`, { name: r.name, date: dayMonth(r.date) })}</p>
              ))}
            </Notice>
          ) : null}
          {shown.violations.length > 0 ? (
            <Notice title={t("plan.week.violations")} tone="warn">
              <ul className="flex list-disc flex-col gap-1 pl-5">
                {shown.violations.map((v, i) => (
                  <li key={i}>{v.message}</li>
                ))}
              </ul>
            </Notice>
          ) : null}
          <p className="text-sm text-muted">
            {leftover && !joined && leftover.from === leftover.to
              ? t("plan.generator.replaceNoteOldDay", { from: dayMonth(shown.start), to: dayMonth(shown.end), old: dayMonth(leftover.to) })
              : leftover && !joined
                ? t("plan.generator.replaceNoteTwo", { from: dayMonth(shown.start), to: dayMonth(shown.end), from2: dayMonth(leftover.from), to2: dayMonth(leftover.to) })
                : t("plan.generator.replaceNote", { from: dayMonth(shown.start), to: dayMonth(leftover ? leftover.to : shown.end) })}
          </p>
          {raceGoalStays !== null ? <p className="text-sm text-muted">{t("plan.generator.raceGoalStays", { time: formatDuration(raceGoalStays) })}</p> : null}
          {saveError ? <Notice tone="bad">{t("plan.generator.saveError")}</Notice> : null}
          <div>
            <Button onClick={save} loading={saving}>
              {t("plan.generator.save")}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** Weeks of a marathon block: phase and km. */
function BlockPreview({ block }: { block: GeneratedBlock }) {
  return (
    <>
      <h3 className="text-md font-semibold text-ink">
        {t("plan.generator.preview")}: {tp("plan.generator.weeks", block.weeks.length)} · {t("plan.generator.starts", { date: dayMonth(block.start) })} ·{" "}
        {t("plan.generator.peak", { km: formatKm(blockPeakKm(block.weeks)) })}
      </h3>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
        {block.weeks.map((w) => (
          <li key={w.index} className="flex flex-col gap-1 rounded-control border border-line px-2 py-2">
            <span className="text-sm text-muted">
              {w.index}. {dayMonth(w.monday)}
            </span>
            <Badge className="self-start" tone={w.phase === "R" ? "ok" : w.phase === "S" ? "accent" : w.phase === "T" ? "warn" : "neutral"}>
              {w.phase}
            </Badge>
            <span className="font-numeric text-md font-semibold text-ink">{formatKm(w.volumeKm)} km</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted">
        {(["B", "B+", "S", "T", "R"] as const).map((p) => `${p} — ${t(`plan.phase.${p}` as MessageKey)}`).join(" · ")}
      </p>
      {block.violations.length === 0 ? <p className="text-md text-ok">{t("plan.generator.noViolations")}</p> : null}
    </>
  );
}
