import { useEffect, useState } from "react";
import { View } from "react-native";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { chosenMoveChange, moveOptions } from "@wydolni/core/week-missed";
import { adaptAfterMissed, adaptForFeeling, ILL_RETURN_DAYS, type AdaptChange, type FeelingReason } from "@wydolni/core/plan-adapt";
import type { PlanDayRow } from "@wydolni/data/plan";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { Row } from "@/components/ui/Row";
import { Segmented } from "@/components/ui/Segmented";
import { applyChanges, changeText, toAdaptDay } from "./adapt";
import { repos } from "./data";
import { dayLabel } from "./format";

type Mode = "missed" | FeelingReason;
const DAY_OPTIONS = ["3", "5", "7"] as const;
const DEFAULT_DAYS: Record<FeelingReason, (typeof DAY_OPTIONS)[number]> = { tired: "3", ill: "5", pain: "7" };
const ADVICE: Record<FeelingReason, "plan.adapt.adviceTired" | "plan.adapt.adviceIll" | "plan.adapt.advicePain"> = {
  tired: "plan.adapt.adviceTired",
  ill: "plan.adapt.adviceIll",
  pain: "plan.adapt.advicePain",
};

/**
 * "Adjust my plan" on the phone Plan tab: missed sessions or a bad stretch (tired / ill / pain) → the proposal from
 * `plan-adapt` in core, one sentence with the reason per changed day → nothing is saved until "Zastosuj zmiany";
 * cancel leaves the plan untouched. Same rules and wording as the web `AdaptPanel`. Guidance only, never a diagnosis.
 */
export function AdaptPlanCard({ today, onApplied }: { today: string; onApplied: () => void }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("missed");
  const [days, setDays] = useState<(typeof DAY_OPTIONS)[number]>("3");
  const [data, setData] = useState<{ rows: PlanDayRow[]; doneDates: string[] } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const monday = startOfWeek(today);
    Promise.all([repos.plan.listRange(monday, addDays(today, 14 + ILL_RETURN_DAYS)), repos.plan.executed(monday, today)]).then(
      ([rows, executed]) => {
        if (alive) setData({ rows, doneDates: executed.filter((e) => e.distanceKm > 0 || e.durationS > 0).map((e) => e.date) });
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [open, today, version]);

  const adaptDays = data?.rows.map(toAdaptDay) ?? [];
  const changes: AdaptChange[] = !data
    ? []
    : mode === "missed"
      ? adaptAfterMissed(adaptDays, { today, doneDates: data.doneDates })
      : adaptForFeeling(adaptDays, { reason: mode, today, days: Number(days) });
  const applicable = changes.filter((c) => c.action !== "keep");
  const byId = new Map((data?.rows ?? []).map((r) => [r.id, r]));

  function close() {
    setOpen(false);
    setData(null);
    setError(false);
  }

  const moveChoices = data && mode === "missed" ? moveOptions(adaptDays, { today, doneDates: data.doneDates }) : [];
  const movable = changes.filter((c) => c.action === "move" || c.action === "skip");

  async function moveTo(change: AdaptChange, toDate: string) {
    const chosen = chosenMoveChange(change.id, change.date, toDate, moveChoices);
    if (!data || !chosen) return;
    setError(false);
    try {
      const count = await applyChanges([chosen], data.rows);
      setMessage(tp("plan.adapt.applied", count));
      close();
      onApplied();
    } catch {
      setError(true);
      setVersion((v) => v + 1); // the plan may have changed (e.g. a coach): propose again from the current one
    }
  }

  async function apply() {
    if (!data) return;
    setError(false);
    try {
      const count = await applyChanges(changes, data.rows);
      setMessage(tp("plan.adapt.applied", count));
      close();
      onApplied();
    } catch {
      setError(true);
      setVersion((v) => v + 1); // the plan may have changed (e.g. a coach): propose again from the current one
    }
  }

  if (!open) {
    return (
      <View style={{ gap: space.sm }}>
        <Button label={t("plan.adapt.sheetOpen")} variant="secondary" onPress={() => { setMessage(null); setOpen(true); }} />
        {message ? (
          <AppText tone="ok" accessibilityLiveRegion="polite">
            {message}
          </AppText>
        ) : null}
      </View>
    );
  }

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("plan.adapt.sheetOpen")}
      </AppText>
      <AppText tone="muted">{t("plan.adapt.lead")}</AppText>
      <Segmented
        label={t("plan.adapt.reason")}
        value={mode}
        options={[
          { value: "missed", label: t("plan.adapt.reasonMissed") },
          { value: "tired", label: t("plan.adapt.reasonTired") },
          { value: "ill", label: t("plan.adapt.reasonIll") },
          { value: "pain", label: t("plan.adapt.reasonPain") },
        ]}
        onChange={(value) => {
          setMode(value);
          if (value !== "missed") setDays(DEFAULT_DAYS[value]);
        }}
      />
      {mode === "missed" ? (
        <AppText tone="muted">{t("plan.adapt.missedLead")}</AppText>
      ) : (
        <>
          <Segmented
            label={t("plan.adapt.days")}
            value={days}
            options={DAY_OPTIONS.map((d) => ({ value: d, label: tp("plan.adapt.daysValue", Number(d)) }))}
            onChange={setDays}
          />
          <Notice>
            <AppText>{t(ADVICE[mode])}</AppText>
          </Notice>
        </>
      )}
      {data ? (
        changes.length === 0 ? (
          <AppText tone="muted">{t("plan.adapt.nothing")}</AppText>
        ) : (
          <View style={{ gap: space.sm }}>
            <AppText variant="label" accessibilityRole="header">
              {t("plan.adapt.preview")}
            </AppText>
            {changes.map((c) => (
              <AppText key={c.id}>• {changeText(c, byId.get(c.id))}</AppText>
            ))}
          </View>
        )
      ) : null}
      {moveChoices.length > 0 && movable.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <AppText variant="label" accessibilityRole="header">
            {t("plan.adapt.chooseDay")}
          </AppText>
          <AppText tone="muted">{t("plan.adapt.chooseDayLead")}</AppText>
          {movable.map((c) => (
            <View key={c.id} style={{ gap: space.xs }}>
              <AppText>{dayLabel(c.date)}</AppText>
              <Row>
                {moveChoices.map((o) => (
                  <Button
                    key={o.date}
                    variant="secondary"
                    label={o.flag === "adjacent-hard" ? t("plan.adapt.chooseDayCaution", { day: dayLabel(o.date) }) : t("plan.adapt.chooseDayOption", { day: dayLabel(o.date) })}
                    onPress={() => void moveTo(c, o.date)}
                  />
                ))}
              </Row>
            </View>
          ))}
        </View>
      ) : null}
      {error ? <AppText tone="muted">{t("plan.day.changeError")}</AppText> : null}
      <Row>
        <Button label={t("plan.adapt.apply")} onPress={() => void apply()} disabled={applicable.length === 0} />
        <Button label={t("plan.adapt.cancel")} variant="ghost" onPress={close} />
      </Row>
    </Card>
  );
}
