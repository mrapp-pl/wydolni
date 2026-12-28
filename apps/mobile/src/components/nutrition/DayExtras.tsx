// Woda, jakość dnia i eksport miesięczny na telefonie.

import { useState } from "react";
import { View } from "react-native";
import { formatMonthLabel } from "@wydolni/core/calendar";
import { extrasDisplayRows, type DayExtrasTotals } from "@wydolni/core/meals";
import { DAY_QUALITY, type DayQuality } from "@wydolni/core/meal-score";
import { MIN_MEALS_FOR_DAY_SPREAD, USEFUL_MEAL_PROTEIN_G, type ProteinDistribution } from "@wydolni/core/nutrition-week";
import { WATER, waterProgress, waterRange, waterStrip } from "@wydolni/core/water";
import { radius, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { useWaterTargetEditable } from "@/lib/account";
import { shareMonthlyXlsx } from "./exportXlsx";
import { useAppTheme } from "@/theme";
import { Bar, Note, dayShort, fmt } from "./parts";

type StripProps = { day: string; rows: { day: string; ml: number }[]; trainingDates: string[]; targetMl: number; otherDaysTargetMl: number };

/** 7 days of water against the target: missing days are gaps (not zero), a dot marks a training day. */
function WaterStrip({ day, rows, trainingDates, targetMl, otherDaysTargetMl }: StripProps) {
  const { c } = useAppTheme();
  const days = waterStrip({ endDate: day, water: rows, trainingDates, targetMl, otherDaysTargetMl });
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="label">{t("nutrition.water.strip.title")}</AppText>
      <View style={{ flexDirection: "row", gap: space.xs }} accessibilityRole="list">
        {days.map((d) => {
          const pct = d.ratio === null ? 0 : Math.max(0, Math.min(1, d.ratio)) * 100;
          const label = t("nutrition.water.strip.dayLabel", {
            day: dayShort(d.date),
            value: d.ml === null ? t("nutrition.water.strip.none") : `${fmt(d.ml, 0)} ml`,
            training: d.training ? `, ${t("nutrition.water.strip.training")}` : "",
          });
          return (
            <View key={d.date} accessible accessibilityLabel={label} style={{ flex: 1, alignItems: "center", gap: space.xs }}>
              <View
                style={{
                  height: 56,
                  width: "100%",
                  justifyContent: "flex-end",
                  overflow: "hidden",
                  borderRadius: radius.control,
                  backgroundColor: c.lane,
                  borderWidth: d.isToday ? 2 : 0,
                  borderColor: c.body,
                }}
              >
                {d.ml !== null ? <View style={{ height: `${Math.max(pct, d.ml > 0 ? 6 : 0)}%`, backgroundColor: c.body }} /> : null}
              </View>
              <AppText variant="caption" tone="muted">
                {dayShort(d.date)}
              </AppText>
              <View style={{ width: 6, height: 6, borderRadius: radius.pill, backgroundColor: d.training ? c.move : "transparent" }} />
            </View>
          );
        })}
      </View>
      <AppText variant="caption" tone="muted">
        {t("nutrition.water.strip.legend")}
      </AppText>
    </View>
  );
}

export function WaterCard({
  ml,
  targetMl,
  perKg,
  bonusMl = 0,
  weightKg,
  onAdd,
  strip,
}: {
  ml: number;
  targetMl: number;
  perKg: number;
  /** part of the target added for a long or hard training day */
  bonusMl?: number;
  weightKg: number | null;
  onAdd: (delta: number) => Promise<void>;
  strip: Omit<StripProps, "targetMl" | "otherDaysTargetMl">;
}) {
  const p = waterProgress(ml, targetMl);
  const range = weightKg !== null ? waterRange(weightKg) : null;
  const editable = useWaterTargetEditable();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  // One write at a time; a failed write shows an error and leaves the total unchanged.
  const add = (delta: number) => {
    if (saving) return;
    setSaving(true);
    setError(false);
    onAdd(delta).then(
      () => setSaving(false),
      () => {
        setSaving(false);
        setError(true);
      },
    );
  };
  return (
    <Card>
      <AppText variant="title">{t("nutrition.water.title")}</AppText>
      <AppText variant="number" accessibilityLiveRegion="polite">
        {p.target > 0 ? t("nutrition.water.progress", { ml: fmt(p.ml, 0), target: fmt(p.target, 0) }) : `${fmt(p.ml, 0)} ml`}
      </AppText>
      {p.target > 0 ? <Bar value={p.ratio} tone={p.reached ? "ok" : "accent"} /> : null}
      <AppText variant="caption" tone="muted">
        {[t("nutrition.water.glasses", { count: p.glasses }), p.target > 0 && !p.reached ? t("nutrition.water.remaining", { ml: fmt(p.remaining, 0) }) : null].filter(Boolean).join(" · ")}
      </AppText>
      {bonusMl > 0 ? (
        <AppText variant="caption" tone="muted">
          {t("nutrition.water.trainingBonus", { ml: fmt(bonusMl, 0) })}
        </AppText>
      ) : null}
      {error ? <Note text={t("common.saveError")} tone="bad" /> : null}
      {p.reached ? <Note text={t("nutrition.water.reached")} tone="ok" /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {WATER.quickAddMl.map((v) => (
          <Button key={v} label={t("nutrition.water.add", { ml: v })} variant="secondary" accessibilityLabel={t("nutrition.water.addLabel", { ml: v })} disabled={saving} onPress={() => add(v)} />
        ))}
        <Button label={t("nutrition.water.undo")} variant="ghost" disabled={saving || ml <= 0} accessibilityLabel={t("nutrition.water.undoLabel")} onPress={() => add(-WATER.glassMl)} />
      </View>
      {/* The week strip and how the goal is set are folded: the card stays a compact "glasses + add" row. */}
      <Disclosure label={t("nutrition.waterMore")}>
        <WaterStrip {...strip} targetMl={targetMl} otherDaysTargetMl={targetMl - bonusMl} />
        <AppText variant="caption" tone="muted">
          {range ? t("nutrition.water.goalHint", { perKg: fmt(perKg, 0), min: fmt(range.min, 0), max: fmt(range.max, 0) }) : t("nutrition.water.noTarget")}
          {range && editable ? ` ${t("nutrition.water.goalChange")}` : null}
        </AppText>
      </Disclosure>
    </Card>
  );
}

/** Wiersz jakości: wartość neutralna + znak i słowo stanu (kolor nigdy sam). */
function QualityRow({ label, value, status, tone }: { label: string; value: string; status: string; tone: "ok" | "warn" | "bad" | "muted" }) {
  const mark = tone === "ok" ? "✓" : tone === "muted" ? "i" : "!";
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm }}>
        <AppText variant="label">{label}</AppText>
        <AppText variant="number">{value}</AppText>
      </View>
      <AppText variant="caption" tone={tone}>
        {`${mark} ${status}`}
      </AppText>
    </View>
  );
}

/** Neutral protein lines: meals reaching a useful portion (2+ meals), and, for a finished day, a dominant meal. */
function ProteinSpreadLine({ spread }: { spread: ProteinDistribution | null }) {
  if (!spread || spread.bySlot.length < MIN_MEALS_FOR_DAY_SPREAD) return null;
  const dominant = spread.dominant;
  const grams = dominant ? (spread.bySlot.find((r) => r.slot === dominant.slot)?.proteinG ?? 0) : 0;
  return (
    <>
      <AppText variant="caption" tone="muted" testID="protein-useful-line">
        {t("nutrition.quality.proteinUseful", { threshold: USEFUL_MEAL_PROTEIN_G, count: spread.usefulMeals, total: spread.bySlot.length })}
      </AppText>
      {dominant ? (
        <AppText variant="caption" tone="muted" testID="protein-spread-line">
          {t("nutrition.quality.proteinSpread", {
            meal: t(`nutrition.meals.types.${dominant.slot}` as MessageKey).toLowerCase(),
            pct: dominant.sharePct,
            grams: fmt(grams, 0),
            total: fmt(spread.totalG, 0),
          })}
        </AppText>
      ) : null}
    </>
  );
}

export function QualityCard({ score, quality, empty, proteinSpread = null }: { score: number | null; quality: DayQuality; empty: boolean; proteinSpread?: ProteinDistribution | null }) {
  const missing = Math.max(quality.sodiumMg.missing, quality.sugarG.missing, quality.fiberG.missing);
  const tone = (s: string) => (s === "alert" ? "bad" : s === "warning" ? "warn" : "ok") as "ok" | "warn" | "bad";
  return (
    <Card>
      <AppText variant="title">{t("nutrition.quality.title")}</AppText>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm }}>
        <AppText>{t("nutrition.quality.dayScore")}</AppText>
        {score !== null ? (
          <AppText variant="number">{t("nutrition.quality.dayScoreValue", { value: fmt(score) })}</AppText>
        ) : (
          <AppText variant="caption" tone="muted">
            {t("nutrition.quality.noScore")}
          </AppText>
        )}
      </View>
      {!empty ? (
        <>
          <QualityRow
            label={t("nutrition.quality.sodium")}
            value={t("nutrition.quality.mg", { value: fmt(quality.sodiumMg.value, 0) })}
            status={t(quality.sodiumMg.status === "alert" ? "nutrition.quality.sodiumAlert" : quality.sodiumMg.status === "warning" ? "nutrition.quality.sodiumWarning" : "nutrition.quality.sodiumOk")}
            tone={tone(quality.sodiumMg.status)}
          />
          <QualityRow
            label={t("nutrition.quality.sugar")}
            value={t("nutrition.quality.g", { value: fmt(quality.sugarG.value, 0) })}
            status={t(quality.sugarG.status === "alert" ? "nutrition.quality.sugarAlert" : quality.sugarG.status === "warning" ? "nutrition.quality.sugarWarning" : "nutrition.quality.sugarOk")}
            tone={tone(quality.sugarG.status)}
          />
          <QualityRow
            label={t("nutrition.quality.fiber")}
            value={t("nutrition.quality.fiberValue", { value: fmt(quality.fiberG.value, 0), target: DAY_QUALITY.fiberTargetG })}
            status={
              quality.fiberG.status === "ok"
                ? t("nutrition.quality.fiberOk")
                : t("nutrition.quality.fiberLow", { value: fmt(Math.max(0, DAY_QUALITY.fiberTargetG - quality.fiberG.value), 0) })
            }
            tone={quality.fiberG.status === "ok" ? "ok" : "muted"}
          />
          <ProteinSpreadLine spread={proteinSpread} />
          {missing > 0 ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.quality.missing", { count: missing })}
            </AppText>
          ) : null}
        </>
      ) : null}
      <AppText variant="caption" tone="muted">
        {t("nutrition.quality.note")}
      </AppText>
    </Card>
  );
}

/** Fibre, sugar and sodium totals for the day: values and coverage only, no targets or judgement. */
export function ExtrasLine({ extras }: { extras: DayExtrasTotals }) {
  const rows = extrasDisplayRows(extras);
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: space.xs }} accessibilityRole="summary" accessibilityLabel={t("nutrition.extras.title")} testID="extras-line">
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {rows.map((r) => (
          <View key={r.key} style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={`${t(`nutrition.extras.${r.key}` as MessageKey)}: ${r.value === null ? t("nutrition.extras.noData") : t(r.unit === "g" ? "nutrition.extras.gramsValue" : "nutrition.extras.mgValue", { value: fmt(r.value, r.unit === "g" ? 1 : 0) })}`}>
            <AppText variant="caption" tone="muted">
              {t(`nutrition.extras.${r.key}` as MessageKey)}
            </AppText>
            {r.value === null ? (
              <AppText variant="caption" tone="muted">
                {t("nutrition.extras.noData")}
              </AppText>
            ) : (
              <AppText variant="number">{t(r.unit === "g" ? "nutrition.extras.gramsValue" : "nutrition.extras.mgValue", { value: fmt(r.value, r.unit === "g" ? 1 : 0) })}</AppText>
            )}
            {r.partial ? (
              <AppText variant="caption" tone="muted">
                {t("nutrition.extras.coverage", { covered: r.covered, total: extras.meals })}
              </AppText>
            ) : null}
          </View>
        ))}
      </View>
      <AppText variant="caption" tone="muted">
        {t("nutrition.extras.note")}
      </AppText>
    </View>
  );
}

/** Miesiąc "YYYY-MM" przesunięty o n. */
function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const monthLabel = formatMonthLabel;

export function ExportCard({ day }: { day: string }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  async function share() {
    setBusy(true);
    setMessage(null);
    const res = await shareMonthlyXlsx(month);
    setBusy(false);
    if (res.kind === "shared") setMessage({ tone: "ok", text: t("nutrition.export.done", { file: res.file }) });
    else setMessage({ tone: "warn", text: t("nutrition.export.error") });
  }

  return (
    <Card>
      <AppText variant="title">{t("nutrition.export.title")}</AppText>
      <AppText variant="caption" tone="muted">
        {t("nutrition.export.lead")}
      </AppText>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Button label="‹" variant="secondary" accessibilityLabel={t("nutrition.export.prevMonth")} onPress={() => setMonth(shiftMonth(month, -1))} />
        <AppText variant="label" style={{ flex: 1, textAlign: "center" }} accessibilityLabel={`${t("nutrition.export.month")}: ${monthLabel(month)}`}>
          {monthLabel(month)}
        </AppText>
        <Button label="›" variant="secondary" accessibilityLabel={t("nutrition.export.nextMonth")} onPress={() => setMonth(shiftMonth(month, 1))} />
      </View>
      <Button label={busy ? t("nutrition.export.working") : t("nutrition.export.share")} variant="secondary" disabled={busy} onPress={() => void share()} />
      <AppText variant="caption" tone="muted">
        {t("nutrition.export.stravaNote")}
      </AppText>
      {message ? <Note text={message.text} tone={message.tone} /> : null}
    </Card>
  );
}
