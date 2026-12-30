"use client";

import { useState, type FormEvent } from "react";
import { dayRange } from "@wydolni/core/calendar";
import { withoutOpenDay } from "@wydolni/core/local-day";
import { HEALTH_GOAL_KINDS } from "@wydolni/core/consent-scope";
import { type GoalKind, dailyGoalProgress, validateSimpleGoal, weeklyKmProgress } from "@wydolni/core/goals";
import { formatDuration } from "@wydolni/core/time";
import { GOAL_KIND_DB, GoalValidationError, raceTargetS, type GoalRow } from "@wydolni/data/goals";
import { raceKm } from "@wydolni/data/races";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { fmt, parseFieldNumber, toField } from "@/components/nutrition/format";
import { repos as planRepos } from "@/components/plan/data";
import { parseRaceTime } from "@/components/plan/format";
import { countdownText } from "@/components/plan/race-logic";
import { SectionTitle, Select } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useSave } from "@/components/ui/useSave";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { goalRepos, type GoalsData } from "./model";
import { ProgressBar } from "@/components/ui/ProgressBar";

type SimpleKind = Exclude<GoalKind, "weight">;
const KINDS: readonly SimpleKind[] = ["steps", "sleep", "weeklyKm", "raceTime"];
/** Miejsca po przecinku przy wyświetlaniu celu. */
const DIGITS: Record<Exclude<SimpleKind, "raceTime">, number> = { steps: 0, sleep: 1, weeklyKm: 1 };

type Props = {
  goals: GoalsData;
  today: string;
  onChanged: () => void;
  /** Zgoda na Dane o zdrowiu — bez niej bez celów kroków i snu. */
  health: boolean;
};

interface Progress {
  fraction: number | null;
  text: string;
}

function progressOf(kind: SimpleKind, row: GoalRow, goals: GoalsData, today: string): Progress | null {
  const week = new Set(dayRange(today, 7));
  const recent = withoutOpenDay(goals.data.days.filter((d) => week.has(d.day)), today);
  if (kind === "steps" || kind === "sleep") {
    const p = dailyGoalProgress(recent.map((d) => (kind === "steps" ? d.steps : d.sleepHours)), row.target_value);
    if (p.average === null) return { fraction: null, text: t("goals.simple.noData") };
    const value = kind === "steps" ? fmt(p.average, 0) : `${fmt(p.average, 1)} h`;
    return {
      fraction: p.fraction,
      text: `${t("goals.simple.average7", { value })} · ${tp("goals.simple.daysHit", p.daysLogged, { hit: p.daysHit })}`,
    };
  }
  if (kind === "weeklyKm") {
    const p = weeklyKmProgress(goals.weekKm, row.target_value);
    return { fraction: p.fraction, text: t("goals.simple.weekDone", { value: fmt(p.doneKm, 1) }) };
  }
  const race = raceOf(row, goals);
  return race ? { fraction: null, text: countdownText(today, race.race_date) } : null;
}

const raceOf = (row: GoalRow | null, goals: GoalsData) => goals.races.find((r) => r.id === row?.race_id) ?? null;

/** Zapisany cel; czas na start z tego samego miejsca co w Startach, gdy biegacz zmienił go później przy starcie. */
function targetValue(kind: SimpleKind, row: GoalRow, goals: GoalsData): number {
  const race = kind === "raceTime" ? raceOf(row, goals) : null;
  return (race && raceTargetS(race, goals.active)) ?? row.target_value;
}

function targetText(kind: SimpleKind, row: GoalRow, goals: GoalsData): string {
  if (kind === "raceTime") {
    return t("goals.simple.target.raceTime", { value: formatDuration(targetValue(kind, row, goals)), race: raceOf(row, goals)?.name ?? "—" });
  }
  return t(`goals.simple.target.${kind}` as MessageKey, { value: fmt(row.target_value, DIGITS[kind]) });
}

function SimpleGoalForm({ kind, row, goals, today, onDone }: { kind: SimpleKind; row: GoalRow | null; goals: GoalsData; today: string; onDone: (saved: boolean) => void }) {
  const [value, setValue] = useState(
    row ? (kind === "raceTime" ? formatDuration(targetValue(kind, row, goals)) : toField(row.target_value, kind === "steps" ? 0 : 1)) : "",
  );
  const [raceId, setRaceId] = useState(row?.race_id ?? goals.races[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const saving = useSave();

  async function save(e: FormEvent) {
    e.preventDefault();
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    const race = goals.races.find((r) => r.id === raceId);
    const target = kind === "raceTime" ? parseRaceTime(value, race ? raceKm(race) : null) : parseFieldNumber(value);
    if (kind === "raceTime" && target === null) return setError(t("goals.simple.errors.time"));
    if (kind === "raceTime" && !raceId) return setError(t("goals.simple.errors.race"));
    // Zakresy celu sprawdza core (te same, co w repozytorium).
    const issue = validateSimpleGoal(kind, target ?? Number.NaN);
    if (issue || target === null) return setError(issue?.message ?? t("goals.simple.errors.time"));
    const saved = await saving.run(async () => {
      try {
        await goalRepos().goals.saveSimple({ kind, target, startDate: today, raceId: kind === "raceTime" ? raceId : null });
        // Jeden czas docelowy na start: plan tempa, fueling i Pulpit czytają go ze startu.
        if (kind === "raceTime") await planRepos().races.update(raceId, { goal_time_s: Math.round(target) });
      } catch (err) {
        setError(err instanceof GoalValidationError ? err.message : t("goals.simple.saveError"));
        throw err;
      }
    });
    if (saved) onDone(true);
  }

  if (kind === "raceTime" && goals.races.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-md text-muted">{t("goals.simple.noRace")}</p>
        <ButtonLink href="/app/starty" variant="secondary">
          {t("nav.races")}
        </ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-wrap items-end gap-3">
        {kind === "raceTime" ? (
          <Select label={t("goals.simple.race")} value={raceId} onChange={(e) => setRaceId(e.target.value)} className="min-w-48">
            {goals.races.map((race) => (
              <option key={race.id} value={race.id}>
                {race.name}
              </option>
            ))}
          </Select>
        ) : null}
        <Field
          label={t(`goals.simple.value.${kind}` as MessageKey)}
          inputMode={kind === "raceTime" ? "text" : "decimal"}
          numeric
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          error={error ?? undefined}
          className="w-44"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={saving.busy}>
          {t("goals.simple.save")}
        </Button>
        <Button variant="ghost" onClick={() => onDone(false)}>
          {t("goals.simple.cancel")}
        </Button>
      </div>
    </form>
  );
}

export function SimpleGoals({ goals, today, onChanged, health }: Props) {
  const [editing, setEditing] = useState<SimpleKind | null>(null);
  const [removing, setRemoving] = useState<SimpleKind | null>(null);
  const [removeError, setRemoveError] = useState(false);
  const byKind = (kind: SimpleKind) => goals.active.find((g) => g.kind === GOAL_KIND_DB[kind]) ?? null;
  const kinds = health ? KINDS : KINDS.filter((kind) => !HEALTH_GOAL_KINDS.includes(GOAL_KIND_DB[kind]));

  async function remove(kind: SimpleKind) {
    const row = byKind(kind);
    setRemoving(null);
    if (!row) return;
    try {
      await goalRepos().goals.setStatus(row.id, "archived");
      setRemoveError(false);
      onChanged();
    } catch {
      setRemoveError(true);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle>{t("goals.simple.title")}</SectionTitle>
      {removeError ? (
        <p role="alert" className="text-sm text-warn">
          {t("goals.simple.removeError")}
        </p>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        message={removing ? t("goals.simple.confirmRemove", { name: t(`goals.kinds.${removing}`) }) : ""}
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
      <p className="-mt-2 text-md text-muted">{t("goals.simple.lead")}</p>
      {!health ? <p className="text-sm text-muted">{t("legal.gate.healthGoalsHidden")}</p> : null}
      <ul className="flex flex-col">
        {kinds.map((kind) => {
          const row = byKind(kind);
          const progress = row ? progressOf(kind, row, goals, today) : null;
          return (
            <li key={kind} className="flex flex-col gap-3 border-t border-line py-4 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm text-muted">{t(`goals.kinds.${kind}`)}</span>
                  <span className="text-md font-semibold text-ink">{row ? targetText(kind, row, goals) : "—"}</span>
                </div>
                {editing !== kind ? (
                  <div className="flex gap-1">
                    <Button variant="secondary" onClick={() => setEditing(kind)}>
                      {row ? t("goals.simple.edit") : t("goals.simple.add")}
                    </Button>
                    {row ? (
                      <Button variant="danger" onClick={() => setRemoving(kind)}>
                        {t("goals.simple.remove")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {progress ? (
                <div className="flex flex-col gap-2">
                  {progress.fraction !== null ? <ProgressBar fraction={progress.fraction} label={t(`goals.kinds.${kind}`)} domain={kind === "sleep" ? "rest" : "move"} /> : null}
                  <p className="font-numeric text-sm text-muted">{progress.text}</p>
                </div>
              ) : null}
              {editing === kind ? (
                <SimpleGoalForm
                  kind={kind}
                  row={row}
                  goals={goals}
                  today={today}
                  onDone={(saved) => {
                    setEditing(null);
                    if (saved) onChanged();
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
