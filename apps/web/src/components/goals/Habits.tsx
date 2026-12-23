"use client";

import { useState, type FormEvent } from "react";
import { HABIT_DEFAULTS, HABIT_KINDS, type HabitKind } from "@wydolni/core/habits";
import type { HabitStatus } from "@wydolni/data/habits";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { fmt, parseFieldNumber } from "@/components/nutrition/format";
import { SectionTitle, Select } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useSave } from "@/components/ui/useSave";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { Icon } from "@/components/ui/Icon";
import { goalRepos } from "./model";

type Props = { habits: HabitStatus[]; today: string; onChanged: () => void };

function defaultName(kind: HabitKind, target: number | null): string {
  if (kind === "custom") return "";
  return t(`goals.habits.defaultName.${kind}`, { target: target === null || !Number.isFinite(target) ? "" : fmt(target, 1) });
}

function StreakLine({ status }: { status: HabitStatus }) {
  const { streak } = status;
  return (
    <span className="text-sm text-muted">
      {streak.current > 0 ? tp("goals.habits.streak", streak.current) : t("goals.habits.last7", { count: streak.last7 })}
      {streak.best > streak.current ? ` · ${t("goals.habits.best", { count: streak.best })}` : ""}
    </span>
  );
}

/** Wiersz nawyku z usuwaniem po potwierdzeniu (seria znika razem z nawykiem). */
function HabitRow({ status, onChanged }: { status: HabitStatus; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    setConfirming(false);
    try {
      await goalRepos().habits.remove(status.habit.id);
      setFailed(false);
      onChanged();
    } catch {
      setFailed(true);
    }
  }

  return (
    <li className="flex min-h-12 pointer-coarse:min-h-14 flex-wrap items-center gap-3 border-t border-line py-2 first:border-t-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-md font-medium text-ink">{status.habit.name}</span>
        <StreakLine status={status} />
        {failed ? (
          <span role="alert" className="text-sm text-warn">
            {t("goals.habits.removeError")}
          </span>
        ) : null}
      </div>
      <Button variant="danger" onClick={() => setConfirming(true)}>
        {t("goals.habits.remove")}
      </Button>
      <ConfirmDialog
        open={confirming}
        message={t("goals.habits.confirmRemove", { name: status.habit.name })}
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(false)}
      />
    </li>
  );
}

/** Lista „Nawyki na dziś” z odhaczaniem (pulpit): zwarte wiersze, seria w jednej linii. */
export function HabitsToday({ habits, today, onChanged }: Props) {
  const [saveFailed, setSaveFailed] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  return (
    <Card className="flex flex-col gap-2">
      <SectionTitle
        action={
          <ButtonLink href="/app/cele#nawyki" variant="ghost" size="sm">
            {t("dashboard.habits.manage")}
            <Icon name="chevronRight" size={16} />
          </ButtonLink>
        }
      >
        {t("dashboard.habits.title")}
      </SectionTitle>
      {habits.length === 0 ? (
        <EmptyState
          icon="goals"
          text={t("dashboard.habits.none")}
          action={
            <ButtonLink href="/app/cele#nawyki" variant="secondary" size="sm">
              {t("dashboard.habits.add")}
            </ButtonLink>
          }
        />
      ) : (
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {habits.map((status) => {
            const auto = status.done && !status.checked;
            return (
              <li key={status.habit.id} className="flex min-h-11 min-w-0 items-center gap-3 border-t border-line py-1.5 first:border-t-0 sm:[&:nth-child(2)]:border-t-0">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={status.done}
                  aria-disabled={auto || undefined}
                  aria-describedby={auto ? `habit-auto-${status.habit.id}` : undefined}
                  onClick={async () => {
                    if (auto) {
                      setHint(status.habit.id);
                      return;
                    }
                    try {
                      await goalRepos().habits.setChecked(status.habit.id, today, !status.checked);
                      setSaveFailed(false);
                      onChanged();
                    } catch {
                      setSaveFailed(true);
                    }
                  }}
                  className={[
                    "flex size-7 shrink-0 items-center justify-center rounded-pill border pointer-coarse:size-11",
                    status.done ? "border-ink bg-ink text-bg" : "border-muted bg-surface text-muted hover:border-ink",
                  ].join(" ")}
                  aria-label={status.habit.name}
                >
                  {status.done ? <Icon name="check" size={16} strokeWidth={2.5} /> : null}
                </button>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className={["truncate text-sm text-ink", status.done ? "font-semibold" : "font-medium"].join(" ")}>{status.habit.name}</span>
                  <span className="truncate text-sm text-muted">
                    {auto ? <span id={`habit-auto-${status.habit.id}`}>{`${t("goals.habits.auto")} · `}</span> : null}
                    <StreakLine status={status} />
                  </span>
                  {hint === status.habit.id ? (
                    <span role="status" className="text-sm text-muted">
                      {t("goals.habits.autoHint")}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {saveFailed ? (
        <p role="alert" className="text-sm text-warn">
          {t("goals.habits.saveError")}
        </p>
      ) : null}
    </Card>
  );
}

/** Zarządzanie nawykami (ekran Cele): lista z serią, dodawanie, usuwanie. */
export function HabitsManager({ habits, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<HabitKind>("steps");
  const [target, setTarget] = useState(String(HABIT_DEFAULTS.steps));
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = useSave();

  function changeKind(next: HabitKind) {
    setKind(next);
    const d = HABIT_DEFAULTS[next];
    setTarget(d === null ? "" : fmt(d, 1));
    setName("");
    setError(null);
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    const value = parseFieldNumber(target);
    const targetValue = value !== null && Number.isFinite(value) && value > 0 ? value : null;
    const finalName = (name.trim() || defaultName(kind, targetValue)).trim();
    if (finalName.length === 0 || finalName.length > 80) return setError(t("goals.habits.errors.name"));
    if (save.busy) return;
    if (!(await save.run(() => goalRepos().habits.add({ name: finalName, kind, target: targetValue })))) return setError(t("goals.habits.saveError"));
    setOpen(false);
    changeKind("steps");
    onChanged();
  }

  const withTarget = kind === "steps" || kind === "water";
  return (
    <Card className="flex flex-col gap-4" id="nawyki">
      <SectionTitle
        action={
          !open ? (
            <Button variant="secondary" onClick={() => setOpen(true)}>
              {t("goals.habits.add")}
            </Button>
          ) : null
        }
      >
        {t("goals.habits.title")}
      </SectionTitle>
      {habits.length === 0 && !open ? <EmptyState icon="goals" text={t("goals.habits.none")} /> : null}
      {habits.length > 0 ? (
        <ul className="flex flex-col">
          {habits.map((status) => (
            <HabitRow key={status.habit.id} status={status} onChanged={onChanged} />
          ))}
        </ul>
      ) : null}
      {open ? (
        <form onSubmit={add} className="flex flex-col gap-3 border-t border-line pt-4" noValidate>
          <div className="flex flex-wrap items-end gap-3">
            <Select label={t("goals.habits.kind")} value={kind} onChange={(e) => changeKind(e.target.value as HabitKind)} className="w-44">
              {HABIT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`goals.habits.kinds.${k}`)}
                </option>
              ))}
            </Select>
            {withTarget ? (
              <Field
                label={`${t("goals.habits.target")} (${kind === "steps" ? t("goals.trends.unit.steps") : "l"})`}
                inputMode="decimal"
                numeric
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-36"
              />
            ) : null}
            <Field
              label={t("goals.habits.name")}
              value={name}
              placeholder={defaultName(kind, parseFieldNumber(target))}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              error={error ?? undefined}
              maxLength={80}
              className="min-w-48 flex-1"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary" disabled={save.busy}>
              {t("goals.habits.add")}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("goals.simple.cancel")}
            </Button>
          </div>
        </form>
      ) : null}
    </Card>
  );
}
