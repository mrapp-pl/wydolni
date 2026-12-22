"use client";

import Link from "next/link";
import { useState } from "react";
import { CATALOG, UNIT_CATEGORIES, type UnitCategory, getUnit } from "@wydolni/core/catalog";
import type { MoveOption } from "@wydolni/core/week-missed";
import { dayHrLimit, estimateWorkKm, formatKm, formatWorkKm } from "@wydolni/core/plan-week";
import { catalogCodeFromId, catalogUnitId, planDayHeadline, planDayKm, type PlanDayRow, type PlanDayStatus } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { useSave } from "@/components/ui/useSave";
import type { Athlete } from "./data";
import { repos } from "./data";
import { dayLabel, parseDecimal, unitPaceText } from "./format";
import { Badge, Select } from "./ui";
import { WorkoutExport } from "./WorkoutExport";
import { CoachNote } from "./CoachNote";

export const STATUSES: readonly PlanDayStatus[] = ["planned", "done", "changed", "skipped"];

export const statusTone = (s: PlanDayStatus) => (s === "done" ? "ok" : s === "changed" ? "accent" : s === "skipped" ? "warn" : "neutral");

export const isRaceDay = (row: PlanDayRow) => row.race_id !== null && row.catalog_unit_id === null;

const CATEGORY_ORDER: UnitCategory[] = ["E", "P", "V", "S", "K", "D", "G"];

export function UnitSelect({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <Select label={t("plan.day.unit")} value={value} onChange={(e) => onChange(e.target.value)}>
      {CATEGORY_ORDER.map((cat) => (
        <optgroup key={cat} label={UNIT_CATEGORIES[cat].name}>
          {CATALOG.filter((u) => u.category === cat).map((u) => (
            <option key={u.code} value={u.code}>
              {u.code} — {u.name}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}

/** Pola dnia planu wyliczone w core (praca w strefach, limit tętna). */
export function computedDayFields(code: string, km: number, athlete: Athlete) {
  const unit = getUnit(code);
  return {
    catalog_unit_id: catalogUnitId(code),
    title: unit?.name ?? code,
    description: unit?.description ?? null,
    planned_distance_m: Math.round(km * 1000),
    intensity: formatWorkKm(estimateWorkKm(code, km, athlete.level, athlete.zones.t10k ?? undefined)) || null,
    hr_limit: dayHrLimit(code, athlete.zones.hr?.zones),
  };
}

export function DayForm({
  initialUnit = "E1",
  initialKm = "",
  initialNote = "",
  onSave,
  onCancel,
}: {
  initialUnit?: string;
  initialKm?: string;
  initialNote?: string;
  onSave: (unit: string, km: number, note: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [unit, setUnit] = useState(initialUnit);
  const [km, setKm] = useState(initialKm);
  const [note, setNote] = useState(initialNote);
  const [submitted, setSubmitted] = useState(false);
  const value = parseDecimal(km);
  const error = (submitted || km !== "") && (value === null || value <= 0 || value > 100) ? t("plan.day.kmError") : undefined;

  return (
    <div className="flex flex-col gap-3 rounded-control border border-line p-3">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <UnitSelect value={unit} onChange={setUnit} />
        <Field label={t("plan.day.km")} inputMode="decimal" numeric value={km} onChange={(e) => setKm(e.target.value)} error={error} />
      </div>
      <Field label={t("plan.day.note")} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={async () => {
            setSubmitted(true);
            if (value === null || value <= 0 || value > 100) return;
            await onSave(unit, value, note.trim());
          }}
        >
          {t("plan.day.save")}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t("plan.day.cancel")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Status dnia w obszarze aria-live: po „Zrobione” przycisk znika, a zmiana statusu musi być ogłoszona czytnikowi ekranu
 * (WCAG 4.1.3). Wrapper istnieje od początku, zmienia się tylko jego tekst.
 */
export function DayStatusBadge({ status }: { status: PlanDayStatus }) {
  return (
    <span aria-live="polite" aria-atomic="true">
      <Badge tone={statusTone(status)}>{t(`plan.status.${status}`)}</Badge>
    </span>
  );
}

/** Jeden dzień planu: jednostka, rozpiska, km, tempa z profilu, limit tętna, status, wykonanie z dziennika. */
export function PlanDayCard({
  row,
  athlete,
  executedKm,
  raceName,
  onChanged,
  doneVariant = "ghost",
  moveTargets,
  onMove,
}: {
  row: PlanDayRow;
  athlete: Athlete;
  executedKm: number | null;
  raceName?: string;
  onChanged: () => void;
  /** „Dziś”: primary (główna akcja ekranu); dzisiejszy wiersz planu: secondary; pozostałe dni: ghost (lista nie „krzyczy”). */
  doneVariant?: "primary" | "secondary" | "ghost";
  /** Free days of this week the session can be moved to (core `plannedMoveOptions`); omitted = no move action. */
  moveTargets?: readonly MoveOption[];
  /** Called with the chosen date; the parent saves, announces and offers undo. */
  onMove?: (toDate: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const code = catalogCodeFromId(row.catalog_unit_id);
  const unit = code ? getUnit(code) : undefined;
  const km = planDayKm(row);
  const race = isRaceDay(row);
  const paces = race ? null : unitPaceText(code, athlete.zones.t10k);
  const hr = row.hr_limit ?? dayHrLimit(code, athlete.zones.hr?.zones);
  const head = planDayHeadline(row, raceName);

  const change = useSave();

  async function setStatus(status: PlanDayStatus) {
    if (await change.run(() => repos().plan.setStatus(row.id, status))) onChanged();
  }

  if (editing && !race) {
    return (
      <DayForm
        initialUnit={code ?? "E1"}
        initialKm={formatKm(km)}
        initialNote={row.athlete_note ?? ""}
        onCancel={() => setEditing(false)}
        onSave={async (newUnit, newKm, note) => {
          const changed = newUnit !== code || Math.abs(newKm - km) > 0.001;
          await repos().plan.update(row.id, {
            ...(changed ? computedDayFields(newUnit, newKm, athlete) : {}),
            athlete_note: note || null,
          });
          setEditing(false);
          onChanged();
        }}
      />
    );
  }

  return (
    <article className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {race ? <Badge tone="accent">{t("plan.day.race")}</Badge> : null}
        <h3 className="text-md font-semibold text-ink">{head.text}</h3>
        {head.km !== null ? <span className="font-numeric text-md text-ink">{formatKm(head.km)} km</span> : null}
        <DayStatusBadge status={row.status} />
      </div>
      {head.catalog ? (
        <Link
          href={`/katalog/${head.catalog.slug}`}
          aria-label={t("plan.day.catalogLabel", { code: head.catalog.code, name: head.catalog.name ? `: ${head.catalog.name}` : "" })}
          className="-my-1 flex min-h-9 w-fit items-center gap-1.5 text-sm pointer-coarse:min-h-11 text-muted underline-offset-2 hover:text-ink hover:underline"
        >
          <Badge size="xs" className="font-semibold">{head.catalog.code}</Badge>
          {head.catalog.name ? <span>{head.catalog.name}</span> : null}
        </Link>
      ) : null}
      {paces || hr ? (
        <p className="font-numeric text-sm text-ink">
          {paces}
          {paces && hr ? " · " : null}
          {hr ? t("plan.day.hrLimit", { bpm: hr }) : null}
        </p>
      ) : !race && unit && unit.paceZones.length > 0 ? (
        <p className="text-sm text-muted">{t("plan.day.noPaces")}</p>
      ) : null}
      {executedKm !== null ? (
        <p className="text-sm text-ok">{t("plan.day.executed", { km: formatKm(executedKm) })}</p>
      ) : null}
      {row.athlete_note ? <p className="text-sm text-muted">{row.athlete_note}</p> : null}
      {row.coach_note ? <CoachNote text={row.coach_note} /> : null}
      {row.description ? (
        <details className="text-sm text-muted">
          <summary className="flex min-h-9 cursor-pointer items-center font-medium pointer-coarse:min-h-11">{t("plan.day.details")}</summary>
          <p className="max-w-prose pt-1">{row.description}</p>
        </details>
      ) : null}
      {/* Na wierzchu tylko „Zrobione”; status, edycja, usuwanie i eksport na zegarek są pod „Więcej”, żeby tydzień mieścił się na ekranie. */}
      {change.error ? (
        <p role="alert" className="text-sm text-warn">
          {t("plan.day.changeError")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
        {row.status === "planned" ? (
          <Button variant={doneVariant} size="sm" onClick={() => setStatus("done")}>
            <Icon name="check" size={16} />
            {t("plan.today.markDone")}
          </Button>
        ) : null}
        <details className="group min-w-0">
          <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 rounded-pill px-3 text-sm font-semibold text-muted hover:bg-lane hover:text-ink pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
            {t("plan.day.more")}
            <Icon name="chevronRight" size={16} className="transition-transform group-open:rotate-90" />
          </summary>
          <div className="flex flex-col gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t("plan.day.statusLabel")}
                value={row.status}
                onChange={(e) => setStatus(e.target.value as PlanDayStatus)}
                className="min-h-9 rounded-control border border-line-strong bg-surface px-3 text-sm text-ink focus-visible:border-accent focus-visible:outline-offset-0 pointer-coarse:min-h-11"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`plan.status.${s}`)}
                  </option>
                ))}
              </select>
              {!race ? (
                <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                  {t("plan.day.edit")}
                </Button>
              ) : null}
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  if (await change.run(() => repos().plan.remove(row.id))) onChanged();
                }}
              >
                {t("plan.day.remove")}
              </Button>
            </div>
            {!race && onMove && moveTargets && row.status === "planned" ? (
              moveTargets.length > 0 ? (
                <select
                  aria-label={t("plan.adapt.moveLabel")}
                  value=""
                  onChange={(e) => e.target.value && onMove(e.target.value)}
                  className="min-h-9 w-fit rounded-control border border-line-strong bg-surface px-3 text-sm text-ink focus-visible:border-accent focus-visible:outline-offset-0 pointer-coarse:min-h-11"
                >
                  <option value="">{t("plan.adapt.moveLabel")}…</option>
                  {moveTargets.map((o) => (
                    <option key={o.date} value={o.date}>
                      {o.flag === "adjacent-hard" ? t("plan.adapt.chooseDayCaution", { day: dayLabel(o.date) }) : dayLabel(o.date)}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm text-muted">{t("plan.adapt.moveNone")}</p>
              )
            ) : null}
            {!race ? <WorkoutExport row={row} athlete={athlete} /> : null}
          </div>
        </details>
      </div>
    </article>
  );
}
