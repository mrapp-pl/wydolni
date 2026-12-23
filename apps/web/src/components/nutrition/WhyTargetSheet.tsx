"use client";

import { useState } from "react";
import { type TargetReason, dayTargetReasons } from "@wydolni/core/target-reasons";
import { t } from "@wydolni/ui-tokens/i18n";
import { DaySheet } from "@/components/ui/DaySheet";
import { TextButton } from "@/components/ui/StepButton";
import { fmt } from "./format";
import type { DayModel } from "./model";

/** One plain-Polish sentence for a reason from core `dayTargetReasons`. */
export function targetReasonLine(r: TargetReason): string {
  switch (r.code) {
    case "noData":
      return t("nutrition.target.why.noData");
    case "energy":
      return r.runKcal > 0 ? t("nutrition.target.why.energy", { tdee: fmt(r.tdeeKcal, 0), run: fmt(r.runKcal, 0) }) : t("nutrition.target.why.energyNoRun", { tdee: fmt(r.tdeeKcal, 0) });
    case "run":
      return t(`nutrition.target.why.run.${r.source}`, { km: fmt(r.km, 1) });
    case "strength":
      return t(r.planned ? "nutrition.target.why.strength.planned" : "nutrition.target.why.strength.logged", { minutes: fmt(r.minutes, 0), kcal: fmt(r.kcal, 0) });
    case "dayKind":
      return t(`nutrition.target.why.dayKind.${r.source}`, { kind: t(`nutrition.dayKind.${r.kind}`).toLowerCase() });
    case "deficit":
      return t(r.from === "goal" ? "nutrition.target.why.deficitGoal" : "nutrition.target.why.deficitManual", { kcal: fmt(r.kcal, 0) });
    case "surplus":
      return t(r.from === "goal" ? "nutrition.target.why.surplusGoal" : "nutrition.target.why.surplusManual", { kcal: fmt(r.kcal, 0) });
    case "kcalFloor":
      return t("nutrition.target.why.kcalFloor", { kcal: fmt(r.kcal, 0) });
    case "weightBasis":
      return r.actualKg !== null && r.actualKg > r.referenceKg + 0.05
        ? t("nutrition.target.why.weightBasisActual", { reference: fmt(r.referenceKg, 1), actual: fmt(r.actualKg, 1) })
        : t("nutrition.target.why.weightBasis", { reference: fmt(r.referenceKg, 1) });
    default:
      return t(`nutrition.target.why.${r.code}`);
  }
}

/** "Why this number?" link and sheet for the day target: lists what core used, adds no calculation. Escape or × closes it. */
export function WhyTargetSheet({ model }: { model: DayModel }) {
  const [open, setOpen] = useState(false);
  const reasons = dayTargetReasons({ target: model.target, kind: model.kind, kindSource: model.kindSource, runKm: model.runKm, runSource: model.runSource, energySource: model.energySource, weightKg: model.weightKg, strengthMin: model.strengthMin, strengthPlanned: model.strengthPlanned });
  return (
    <>
      <TextButton onClick={() => setOpen(true)} aria-haspopup="dialog" className="self-start">
        {t("nutrition.target.why.link")}
      </TextButton>
      <DaySheet open={open} onClose={() => setOpen(false)} title={t("nutrition.target.why.title")} closeLabel={t("nutrition.target.why.close")}>
        <p className="text-sm text-muted">{t("nutrition.target.why.intro")}</p>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-ink">
          {reasons.map((r) => (
            <li key={r.code}>{targetReasonLine(r)}</li>
          ))}
        </ul>
      </DaySheet>
    </>
  );
}
