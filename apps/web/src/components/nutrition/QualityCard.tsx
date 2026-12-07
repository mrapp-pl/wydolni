"use client";

import { DAY_QUALITY } from "@wydolni/core/meal-score";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { fmt } from "./format";
import type { DayModel } from "./model";
import { SectionTitle } from "./ui";

type Tone = "ok" | "warn" | "bad" | "info";

const toneStyle: Record<Tone, { icon: "check" | "alert" | "info"; className: string }> = {
  ok: { icon: "check", className: "text-ok" },
  warn: { icon: "alert", className: "text-warn" },
  bad: { icon: "alert", className: "text-bad" },
  info: { icon: "info", className: "text-muted" },
};

/** Wiersz: nazwa, wartość (neutralna) i stan — zawsze ikona + słowo, kolor tylko wzmacnia. */
function Row({ label, value, status, tone }: { label: string; value: string; status: string; tone: Tone }) {
  const s = toneStyle[tone];
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line py-1.5 last:border-b-0">
      <span className="text-sm font-medium text-ink">{label}</span>
      <span className="flex min-w-0 items-center gap-2">
        <span className="font-numeric text-sm font-semibold whitespace-nowrap text-ink">{value}</span>
        <span className={["flex items-center gap-1 text-xs", s.className].join(" ")}>
          <Icon name={s.icon} size={16} className="shrink-0" />
          <span className={tone === "info" ? "text-muted" : "text-ink"}>{status}</span>
        </span>
      </span>
    </li>
  );
}

/** Jakość dnia: średnia ocena posiłków, sód, cukry, błonnik. */
export function QualityCard({ model }: { model: DayModel }) {
  const { quality, dayScore } = model;
  const empty = model.groups.length === 0;
  const missing = Math.max(quality.sodiumMg.missing, quality.sugarG.missing, quality.fiberG.missing);
  const sodiumTone: Tone = quality.sodiumMg.status === "alert" ? "bad" : quality.sodiumMg.status === "warning" ? "warn" : "ok";
  const sugarTone: Tone = quality.sugarG.status === "alert" ? "bad" : quality.sugarG.status === "warning" ? "warn" : "ok";
  const fiberLeft = Math.max(0, DAY_QUALITY.fiberTargetG - quality.fiberG.value);

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="quality-title">
      <SectionTitle id="quality-title">{t("nutrition.quality.title")}</SectionTitle>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm text-ink">{t("nutrition.quality.dayScore")}</span>
        {dayScore !== null ? (
          <span className="text-xl font-semibold whitespace-nowrap text-ink">{t("nutrition.quality.dayScoreValue", { value: fmt(dayScore) })}</span>
        ) : (
          <span className="text-sm text-muted">{t("nutrition.quality.noScore")}</span>
        )}
      </div>
      {!empty ? (
        <ul className="flex flex-col">
          {/* Bez żadnej wartości w posiłkach dnia: „brak danych” zamiast 0 i „w normie”. */}
          {quality.sodiumMg.known === 0 ? (
            <Row label={t("nutrition.quality.sodium")} value="—" status={t("nutrition.quality.noData")} tone="info" />
          ) : (
            <Row
              label={t("nutrition.quality.sodium")}
              value={t("nutrition.quality.mg", { value: fmt(quality.sodiumMg.value, 0) })}
              status={t(quality.sodiumMg.status === "alert" ? "nutrition.quality.sodiumAlert" : quality.sodiumMg.status === "warning" ? "nutrition.quality.sodiumWarning" : "nutrition.quality.sodiumOk")}
              tone={sodiumTone}
            />
          )}
          {quality.sugarG.known === 0 ? (
            <Row label={t("nutrition.quality.sugar")} value="—" status={t("nutrition.quality.noData")} tone="info" />
          ) : (
            <Row
              label={t("nutrition.quality.sugar")}
              value={t("nutrition.quality.g", { value: fmt(quality.sugarG.value, 0) })}
              status={t(quality.sugarG.status === "alert" ? "nutrition.quality.sugarAlert" : quality.sugarG.status === "warning" ? "nutrition.quality.sugarWarning" : "nutrition.quality.sugarOk")}
              tone={sugarTone}
            />
          )}
          <Row
            label={t("nutrition.quality.fiber")}
            value={t("nutrition.quality.fiberValue", { value: fmt(quality.fiberG.value, 0), target: DAY_QUALITY.fiberTargetG })}
            status={quality.fiberG.status === "ok" ? t("nutrition.quality.fiberOk") : t("nutrition.quality.fiberLow", { value: fmt(fiberLeft, 0) })}
            tone={quality.fiberG.status === "ok" ? "ok" : "info"}
          />
        </ul>
      ) : null}
      {!empty && model.proteinSpread.concentrated && model.proteinSpread.top ? (
        <p className="text-sm text-ink">
          {t("nutrition.quality.proteinSpread", {
            share: fmt(model.proteinSpread.top.share * 100, 0),
            value: fmt(model.proteinSpread.top.proteinG, 0),
            meal: t(`nutrition.meals.types.${model.proteinSpread.top.slot}`).toLowerCase(),
          })}
        </p>
      ) : null}
      {!empty && missing > 0 ? <p className="text-xs text-muted">{t("nutrition.quality.missing", { count: missing })}</p> : null}
      <details className="text-xs text-muted">
        <summary className="flex min-h-9 cursor-pointer items-center font-medium pointer-coarse:min-h-11">{t("nutrition.quality.noteTitle")}</summary>
        <p className="pt-1">{t("nutrition.quality.note")}</p>
      </details>
    </Card>
  );
}
