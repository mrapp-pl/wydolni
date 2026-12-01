"use client";

import Link from "next/link";
import { useState } from "react";
import { DAY_KINDS, type DayKind, carbsTargetLabel, dayBalance } from "@wydolni/core/meals";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { checkNumber, fmt, toField } from "./format";
import type { DayData, DayModel, Repos } from "./model";
import { Kcal, Notice, ProgressBar, SectionTitle, Segmented } from "./ui";

type Props = { data: DayData; model: DayModel; repos: Repos; onSaved: () => void };

export const kindLabel = (kind: DayKind) => t(`nutrition.dayKind.${kind}`);

/** Liczba kcal bez łamania linii: na wąskim ekranie mniejsza czcionka, jednostka drobniej obok. */
function Stat({ label, value, tone }: { label: string; value: string; tone?: "warn" }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-xs font-medium text-muted">{label}</span>
      <Kcal value={value} className={["text-lg font-semibold sm:text-xl", tone === "warn" ? "text-warn" : "text-ink"].join(" ")} />
    </div>
  );
}

function MacroRow({ label, eaten, target, targetText, extra }: { label: string; eaten: number; target: number; targetText?: string; extra?: string }) {
  const ratio = target > 0 ? eaten / target : 0;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-sm font-medium text-ink">{label}</span>
      <ProgressBar value={ratio} tone={ratio > 1.1 ? "warn" : "accent"} label={label} />
      <span className="font-numeric text-xs text-muted">
        {t("nutrition.macros.progress", { eaten: fmt(eaten, 0), target: targetText ?? fmt(target, 0) })}
        {extra ? ` · ${extra}` : ""}
      </span>
    </div>
  );
}

export function DayTargetCard({ data, model, repos, onSaved }: Props) {
  const { target, eaten } = model;
  const manualKm = data.nutritionDay?.run_km ?? null;
  const [kmText, setKmText] = useState(toField(manualKm));
  const [kmError, setKmError] = useState<string | null>(null);

  async function saveKind(kind: DayKind | null) {
    await repos.nutrition.saveDay(data.day, { kind });
    onSaved();
  }

  async function saveKm() {
    const { value, error } = checkNumber(kmText, 0, 300);
    if (error) {
      setKmError(error === "range" ? t("nutrition.errors.range", { min: 0, max: 300 }) : t("nutrition.errors.number"));
      return;
    }
    setKmError(null);
    if (value === manualKm) return;
    await repos.nutrition.saveDay(data.day, { run_km: value });
    onSaved();
  }

  const balance = target ? dayBalance(target.kcal, eaten.kcal) : null;
  const energyNote = target
    ? target.surplus > 0.5
      ? t("nutrition.target.surplus", { value: fmt(target.surplus, 0) })
      : target.deficit > 0.5
      ? t("nutrition.target.deficit", { value: fmt(target.deficit, 0) })
      : target.exempt
        ? t(model.kind === "race" ? "nutrition.target.exemptRace" : "nutrition.target.exemptTraining")
        : model.energySource === "goal" && (data.goalKcalChange ?? 0) < 0
          ? t("nutrition.target.noDeficitToday")
          : t("nutrition.target.maintenance")
    : null;

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="day-target-title">
      <SectionTitle id="day-target-title">{t("nutrition.target.title")}</SectionTitle>

      {target && balance ? (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Stat label={t("nutrition.target.goal")} value={fmt(target.kcal, 0)} />
            <Stat label={t("nutrition.target.eaten")} value={fmt(eaten.kcal, 0)} />
            {balance.remaining >= 0 ? (
              <Stat label={t("nutrition.target.left")} value={fmt(balance.remaining, 0)} />
            ) : (
              <Stat label={t("nutrition.target.over")} value={fmt(-balance.remaining, 0)} tone="warn" />
            )}
          </div>
          <ProgressBar
            value={balance.ratio}
            tone={balance.status === "over" ? "warn" : balance.status === "onTarget" ? "ok" : "accent"}
            label={t("nutrition.target.eaten")}
          />
          <p className="-mt-1 text-xs text-muted">
            {t("nutrition.target.tdee", { value: fmt(target.energy.tdee, 0) })} · {energyNote}
            {model.energySource === "goal" ? (
              <>
                {" · "}
                <Link href="/app/cele" className="font-semibold text-ink underline-offset-2 hover:underline">
                  {t("nutrition.target.fromGoal")}
                </Link>
              </>
            ) : null}
          </p>
          {!target.reductionAllowed ? <Notice>{t("nutrition.target.minor")}</Notice> : null}
          {target.carbsProtected ? <Notice>{t("nutrition.target.carbsProtected")}</Notice> : null}
          {target.carbsReduced ? <Notice>{t("nutrition.target.carbsReduced")}</Notice> : null}
          {target.kcalFloor !== null ? <Notice>{t("nutrition.target.kcalFloor", { kcal: fmt(target.kcalFloor, 0) })}</Notice> : null}
          {model.deficitShift && target.deficit > model.deficitShift.averagePerDay + 0.5 ? (
            <p className="text-xs text-muted">{t("nutrition.target.deficitShifted", { average: fmt(model.deficitShift.averagePerDay, 0) })}</p>
          ) : null}
          {model.weightKg !== null && target.macros.referenceWeightKg < model.weightKg - 0.05 ? (
            <p className="text-xs text-muted">{t("nutrition.macros.referenceNote", { kg: fmt(target.macros.referenceWeightKg, 1) })}</p>
          ) : null}

          <div className="grid grid-cols-3 gap-x-4">
            <MacroRow label={t("nutrition.macros.protein")} eaten={eaten.proteinG} target={target.macros.proteinG} />
            <MacroRow
              label={t("nutrition.macros.carbs")}
              eaten={eaten.carbsG}
              target={target.macros.carbsRangeG.min}
              targetText={carbsTargetLabel(target.macros.carbsRangeG, (g) => fmt(g, 0))}
            />
            <MacroRow label={t("nutrition.macros.fat")} eaten={eaten.fatG} target={target.macros.fatG} />
          </div>
        </>
      ) : (
        <Notice>{data.settings ? t("nutrition.target.needsWeight") : t("nutrition.target.needsSettings")}</Notice>
      )}

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <Segmented
          label={t("nutrition.dayKind.label")}
          options={DAY_KINDS.map((k) => ({ value: k, label: kindLabel(k) }))}
          value={model.kind}
          onChange={(k) => void saveKind(k)}
        />
        {data.planKind ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{t("nutrition.dayKind.fromPlan", { kind: kindLabel(data.planKind) })}</span>
            {model.kindSource === "manual" && model.kind !== data.planKind ? (
              <button type="button" onClick={() => void saveKind(null)} className="min-h-10 pointer-coarse:min-h-11 px-2 font-semibold text-accent hover:underline">
                {t("nutrition.dayKind.resetToPlan")}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {data.journalKm !== null ? (
        <p className="text-sm text-muted">{t("nutrition.target.runFromJournal", { value: fmt(data.journalKm) })}</p>
      ) : (
        <form
          className="flex max-w-xs flex-col gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void saveKm();
          }}
        >
          <Field
            label={t("nutrition.target.runKm")}
            inputMode="decimal"
            numeric
            value={kmText}
            placeholder={data.planKm !== null ? toField(data.planKm) : "0"}
            onChange={(e) => setKmText(e.target.value)}
            onBlur={() => void saveKm()}
            error={kmError ?? undefined}
            hint={data.planKm !== null ? t("nutrition.target.runPlanHint", { value: fmt(data.planKm) }) : undefined}
          />
        </form>
      )}
    </Card>
  );
}
