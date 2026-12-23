"use client";

import Link from "next/link";
import { useState } from "react";
import { DAY_KINDS, type DayKind, carbsTargetLabel, dayBalance } from "@wydolni/core/meals";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SaveError } from "@/components/ui/SaveError";
import { attemptSave } from "@/components/ui/useSave";
import { TextButton } from "@/components/ui/StepButton";
import { Icon } from "@/components/ui/Icon";
import { Field } from "@/components/ui/Field";
import { MacroBars } from "@/components/ui/MacroBars";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { gramsPerKg } from "@wydolni/core/nutrition-week";
import { checkNumber, fmt, toField } from "./format";
import type { DayData, DayModel, Repos } from "./model";
import { Kcal, SectionTitle, Segmented } from "./ui";
import { Notice } from "@/components/ui/Notice";
import { Caption } from "@/components/ui/Caption";
import { WhyTargetSheet } from "./WhyTargetSheet";

type Props = { data: DayData; model: DayModel; repos: Repos; onSaved: () => void };

/** One neutral line before a key session; hidden when core has nothing to say. */
export function FuelHintLine({ hint }: { hint: NonNullable<DayModel["fuelHint"]> }) {
  const key = hint.when === "tomorrow" ? "tomorrow" : hint.status === "low" ? "todayLow" : "todayOk";
  return (
    <Notice tone="info">
      {t(`nutrition.fuelHint.${key}`, { kind: kindLabel(hint.kind).toLowerCase(), logged: fmt(hint.carbsLoggedG, 0), target: fmt(hint.carbsTargetG, 0) })}
    </Notice>
  );
}

/** Fibre, sugar and sodium totals for the day: values and coverage only, no targets or judgement. */
export function ExtrasLine({ extras }: { extras: DayModel["extras"] }) {
  if (extras.meals === 0) return null;
  const rows = [
    { key: "fiber", label: t("nutrition.extras.fiber"), total: extras.fiberG, unit: "g" },
    { key: "sugar", label: t("nutrition.extras.sugar"), total: extras.sugarG, unit: "g" },
    { key: "sodium", label: t("nutrition.extras.sodium"), total: extras.sodiumMg, unit: "mg" },
  ] as const;
  if (rows.every((r) => r.total.value === null)) return null;
  return (
    <div className="flex flex-col gap-1 border-t border-line pt-3" aria-label={t("nutrition.extras.title")} role="group">
      <dl className="grid grid-cols-3 gap-2">
        {rows.map((r) => (
          <div key={r.key} className="flex min-w-0 flex-col">
            <dt><Caption>{r.label}</Caption></dt>
            <dd className="font-numeric text-lg font-semibold text-ink">
              {r.total.value === null ? (
                <span className="text-sm font-normal text-muted">{t("nutrition.extras.noData")}</span>
              ) : (
                t(r.unit === "g" ? "nutrition.extras.gramsValue" : "nutrition.extras.mgValue", { value: fmt(r.total.value, r.unit === "g" ? 1 : 0) })
              )}
            </dd>
            {r.total.value !== null && r.total.covered < extras.meals ? (
              <dd className="text-xs text-muted">{t("nutrition.extras.coverage", { covered: r.total.covered, total: extras.meals })}</dd>
            ) : null}
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">{t("nutrition.extras.note")}</p>
    </div>
  );
}

export const kindLabel = (kind: DayKind) => t(`nutrition.dayKind.${kind}`);

/** "4,1 g/kg" for what has been eaten so far; undefined without a weight. */
function perKgCaption(grams: number, weightKg: number | null): string | undefined {
  const value = gramsPerKg(grams, weightKg);
  return value === null ? undefined : t("nutrition.macros.perKg", { value: fmt(value, 1) });
}

/** Liczba kcal bez łamania linii: na wąskim ekranie mniejsza czcionka, jednostka drobniej obok. */
function Stat({ label, value, tone }: { label: string; value: string; tone?: "warn" }) {
  return (
    <div className="flex min-w-0 flex-col">
      <Caption>{label}</Caption>
      <Kcal value={value} className={["text-lg font-semibold sm:text-xl", tone === "warn" ? "text-warn" : "text-ink"].join(" ")} />
    </div>
  );
}

export function DayTargetCard({ data, model, repos, onSaved }: Props) {
  const { target, eaten } = model;
  const manualKm = data.nutritionDay?.run_km ?? null;
  const [kmText, setKmText] = useState(toField(manualKm));
  const [kmError, setKmError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  /** No guard against a second write: a quick change of mind ("Akcent", then "Długi") must win, not get dropped. */
  async function write(patch: { kind: DayKind | null } | { run_km: number | null }) {
    const ok = await attemptSave(() => repos.nutrition.saveDay(data.day, patch));
    setFailed(!ok);
    if (ok) onSaved();
  }

  async function saveKind(kind: DayKind | null) {
    await write({ kind });
  }

  async function saveKm() {
    const { value, error } = checkNumber(kmText, 0, 300);
    if (error) {
      setKmError(error === "range" ? t("nutrition.errors.range", { min: 0, max: 300 }) : t("nutrition.errors.number"));
      return;
    }
    setKmError(null);
    if (value === manualKm) return;
    await write({ run_km: value });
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
          <div className="flex items-center gap-4">
            <ProgressRing
              domain="food"
              value={eaten.kcal}
              target={target.kcal}
              size={120}
              label={t("nutrition.target.ringLabel", { eaten: fmt(eaten.kcal, 0), target: fmt(target.kcal, 0) })}
              stateLabel={{ met: t("nutrition.target.ringMet"), over: t("nutrition.target.over") }}
            >
              <span className="font-numeric text-xxl font-bold leading-none">{fmt(eaten.kcal, 0)}</span>
              <span className="mt-0.5 text-xs font-medium text-muted">{t("nutrition.kcalUnit")}</span>
            </ProgressRing>
            <div className="flex min-w-0 flex-1 flex-wrap gap-x-6 gap-y-2">
              <Stat label={t("nutrition.target.goal")} value={fmt(target.kcal, 0)} />
              {balance.remaining >= 0 ? (
                <Stat label={t("nutrition.target.left")} value={fmt(balance.remaining, 0)} />
              ) : (
                <Stat label={t("nutrition.target.over")} value={fmt(-balance.remaining, 0)} tone="warn" />
              )}
            </div>
          </div>
          <p className="-mt-1 text-xs text-muted">
            {t("nutrition.target.tdee", { value: fmt(target.energy.tdee, 0) })} · {energyNote}
            {model.energySource === "goal" ? (
              <>
                {" · "}
                <Link href="/app/cele" className="inline-flex min-h-10 items-center font-semibold text-ink underline-offset-2 hover:underline pointer-coarse:min-h-11">
                  {t("nutrition.target.fromGoal")}
                </Link>
              </>
            ) : null}
          </p>
          <WhyTargetSheet model={model} />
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

          <MacroBars
            ariaLabel={t("nutrition.macros.groupLabel")}
            overLabel={t("nutrition.target.over")}
            bars={[
              { key: "protein", label: t("nutrition.macros.protein"), value: eaten.proteinG, target: target.macros.proteinG, unit: "g", caption: perKgCaption(eaten.proteinG, model.weightKg) },
              {
                key: "carbs",
                label: t("nutrition.macros.carbs"),
                value: eaten.carbsG,
                target: target.macros.carbsRangeG.min,
                targetText: carbsTargetLabel(target.macros.carbsRangeG, (g) => fmt(g, 0)),
                unit: "g",
                caption: perKgCaption(eaten.carbsG, model.weightKg),
              },
              { key: "fat", label: t("nutrition.macros.fat"), value: eaten.fatG, target: target.macros.fatG, unit: "g" },
            ]}
          />
        </>
      ) : (
        <>
          <Notice>{data.settings ? t("nutrition.target.needsWeight") : t("nutrition.target.needsSettings")}</Notice>
          <ButtonLink href={data.settings ? "#wellness" : "#dane-do-wyliczen"} variant="secondary" size="sm" className="self-start">
            {data.settings ? t("nutrition.target.addWeight") : t("nutrition.target.addSettings")}
          </ButtonLink>
        </>
      )}

      <ExtrasLine extras={model.extras} />

      <details className="group border-t border-line pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
          {t("nutrition.dayKind.summary", { kind: kindLabel(model.kind) })}
          <Icon name="chevronRight" size={18} className="text-muted transition-transform group-open:rotate-90" />
        </summary>
      <div className="flex flex-col gap-2 pt-2">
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
              <TextButton onClick={() => void saveKind(null)}>{t("nutrition.dayKind.resetToPlan")}</TextButton>
            ) : null}
          </div>
        ) : model.kindSource === "journal" ? (
          <p className="text-sm text-muted">{t("nutrition.dayKind.fromJournal", { kind: kindLabel(model.kind) })}</p>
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
      <SaveError show={failed} />
      </details>
    </Card>
  );
}
