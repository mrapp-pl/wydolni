"use client";

import { WATER, waterProgress, waterRange } from "@wydolni/core/water";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { fmt } from "./format";
import type { DayData, DayModel, Repos } from "./model";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SectionTitle } from "./ui";
import { WaterStrip } from "./WaterStrip";
import { Notice } from "@/components/ui/Notice";
import { useSave } from "@/components/ui/useSave";
import { useWaterTargetEditable } from "@/lib/account";

type Props = { data: DayData; model: DayModel; repos: Repos; onSaved: () => void };

/** Licznik wody dnia: szybkie +250 / +500 ml, cofnięcie 250 ml, cel z masy ciała. */
export function WaterCard({ data, model, repos, onSaved }: Props) {
  const progress = waterProgress(data.waterMl, model.waterTargetMl);
  const range = model.weightKg !== null ? waterRange(model.weightKg) : null;

  const editable = useWaterTargetEditable();
  const { busy, error, run } = useSave();

  async function add(ml: number) {
    // Refresh only after a successful write, so the total never shows an unsaved amount.
    if (await run(() => repos.nutrition.addWater(data.day, ml))) onSaved();
  }

  return (
    <Card id="water" className="scroll-mt-20 flex flex-col gap-3" aria-labelledby="water-title">
      <SectionTitle id="water-title">{t("nutrition.water.title")}</SectionTitle>
      <div className="flex flex-col gap-2">
        <p className="text-xl font-semibold whitespace-nowrap text-ink" aria-live="polite">
          {progress.target > 0
            ? t("nutrition.water.progress", { ml: fmt(progress.ml, 0), target: fmt(progress.target, 0) })
            : `${fmt(progress.ml, 0)} ml`}
        </p>
        {progress.target > 0 ? <ProgressBar fraction={progress.ratio} domain="body" label={t("nutrition.water.title")} /> : null}
        <p className="text-sm text-muted">
          {[t("nutrition.water.glasses", { count: progress.glasses }), progress.target > 0 && !progress.reached ? t("nutrition.water.remaining", { ml: fmt(progress.remaining, 0) }) : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {model.waterBonusMl > 0 ? <p className="text-xs text-muted">{t("nutrition.water.trainingBonus", { ml: fmt(model.waterBonusMl, 0) })}</p> : null}
      {error ? <Notice tone="bad">{t("common.saveError")}</Notice> : null}
      {progress.reached ? (
        <Notice tone="ok">
          {t("nutrition.water.reached")}
        </Notice>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {WATER.quickAddMl.map((ml) => (
          <Button key={ml} variant="secondary" size="sm" onClick={() => void add(ml)} disabled={busy} aria-label={t("nutrition.water.addLabel", { ml })}>
            {t("nutrition.water.add", { ml })}
          </Button>
        ))}
        <Button variant="ghost" size="sm" onClick={() => void add(-WATER.glassMl)} disabled={busy || data.waterMl <= 0} aria-label={t("nutrition.water.undoLabel")}>
          {t("nutrition.water.undo")}
        </Button>
      </div>
      <details className="group">
        <summary className="-mb-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
          {t("nutrition.water.strip.title")}
          <Icon name="chevronRight" size={18} className="text-muted transition-transform group-open:rotate-90" />
        </summary>
        <div className="flex flex-col gap-2 pt-1 pb-2">
          <WaterStrip data={data} model={model} />
          <p className="text-xs text-muted">
            {range ? t("nutrition.water.goalHint", { perKg: fmt(model.waterMlPerKg, 0), min: fmt(range.min, 0), max: fmt(range.max, 0) }) : t("nutrition.water.noTarget")}
            {range && editable ? ` ${t("nutrition.water.goalChange")}` : null}
          </p>
        </div>
      </details>
    </Card>
  );
}
