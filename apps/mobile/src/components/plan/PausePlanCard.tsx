import { useEffect, useState } from "react";
import { View } from "react-native";
import { addDays } from "@wydolni/core/calendar";
import { pausePlan } from "@wydolni/core/plan-adapt";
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

const PAUSE_OPTIONS = ["3", "5", "7", "10", "14", "21", "28"] as const;
/** How far ahead the plan is loaded for the preview (days from today). */
const LOOKAHEAD_DAYS = 400;

/**
 * "I took a break" on the phone Plan tab: pick how many days were missed → preview of the shifted plan and the
 * easier return from `pausePlan` in core → nothing is saved until "Apply"; cancel leaves the plan untouched.
 * Same rules, storage and wording as the web `PausePanel`. Guidance only, never medical advice.
 */
export function PausePlanCard({ today, onApplied }: { today: string; onApplied: () => void }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<(typeof PAUSE_OPTIONS)[number]>("7");
  const [rows, setRows] = useState<PlanDayRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    repos.plan.listRange(today, addDays(today, LOOKAHEAD_DAYS)).then(
      (r) => {
        if (alive) setRows(r);
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [open, today, version]);

  const proposal = rows ? pausePlan(rows.map(toAdaptDay), { from: today, days: Number(days) }) : null;
  const moved = proposal?.shifts.filter((c) => c.action === "move").length ?? 0;
  const dropped = proposal?.shifts.filter((c) => c.action === "skip") ?? [];
  const comeback = proposal?.comeback.changes.filter((c) => c.action !== "keep") ?? [];
  const byId = new Map((rows ?? []).map((r) => [r.id, r]));

  function close() {
    setOpen(false);
    setRows(null);
    setError(false);
  }

  async function apply() {
    if (!rows || !proposal) return;
    setError(false);
    try {
      const count = await applyChanges([...proposal.shifts, ...comeback], rows);
      setMessage(tp("plan.pause.applied", count));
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
        <Button
          label={t("plan.pause.open")}
          variant="secondary"
          onPress={() => {
            setMessage(null);
            setOpen(true);
          }}
        />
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
        {t("plan.pause.title")}
      </AppText>
      <AppText tone="muted">{t("plan.pause.lead")}</AppText>
      <Segmented
        label={t("plan.pause.days")}
        value={days}
        options={PAUSE_OPTIONS.map((d) => ({ value: d, label: tp("plan.adapt.daysValue", Number(d)) }))}
        onChange={setDays}
      />
      {proposal ? (
        <View style={{ gap: space.sm }}>
          <AppText>{moved === 0 ? t("plan.pause.nothing") : t("plan.pause.summary", { count: tp("plan.pause.workouts", moved), date: dayLabel(proposal.resumeDate) })}</AppText>
          {proposal.raceAffected ? (
            <Notice>
              <AppText>{t("plan.pause.raceAffected")}</AppText>
            </Notice>
          ) : null}
          {dropped.map((c) => (
            <AppText key={c.id}>• {changeText(c, byId.get(c.id))}</AppText>
          ))}
          {comeback.length > 0 ? (
            <>
              <AppText variant="label" accessibilityRole="header">
                {t("plan.pause.comeback")}
              </AppText>
              {comeback.map((c) => (
                <AppText key={c.id}>• {changeText(c, byId.get(c.id))}</AppText>
              ))}
            </>
          ) : null}
        </View>
      ) : null}
      {error ? <AppText tone="muted">{t("plan.day.changeError")}</AppText> : null}
      <Row>
        <Button label={t("plan.adapt.apply")} onPress={() => void apply()} disabled={moved === 0} />
        <Button label={t("plan.adapt.cancel")} variant="ghost" onPress={close} />
      </Row>
    </Card>
  );
}
