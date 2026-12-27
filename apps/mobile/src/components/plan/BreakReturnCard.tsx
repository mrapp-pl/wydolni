import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { addDays } from "@wydolni/core/calendar";
import { breakReturnCard } from "@wydolni/core/plan-adapt";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Row } from "@/components/ui/Row";
import { applyChanges, changeText, toAdaptDay } from "./adapt";
import { repos } from "./data";

const LOOKBACK_DAYS = 60;
const AHEAD_DAYS = 21;
const DISMISS_KEY = "wydolni.breakReturn.dismissed";

/**
 * Return after a break (same rule and wording as the web card): when no run or ticked workout has happened for a few
 * days, one proposal with reasons. Nothing changes until "Apply"; "Not now" hides the card for the rest of the day
 * (remembered on the device, no database).
 */
export function BreakReturnCard({ today, onApplied, onVisible }: { today: string; onApplied: () => void; onVisible?: (visible: boolean) => void }) {
  const [data, setData] = useState<{ rows: PlanDayRow[]; activeDates: string[] } | null>(null);
  const [hidden, setHidden] = useState(true);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const from = addDays(today, -LOOKBACK_DAYS);
        const [rows, executed, dismissed] = await Promise.all([
          repos.plan.listRange(from, addDays(today, AHEAD_DAYS)),
          repos.plan.executed(from, addDays(today, -1)),
          AsyncStorage.getItem(DISMISS_KEY).catch(() => null),
        ]);
        if (!alive) return;
        const activeDates = [
          ...executed.filter((e) => e.distanceKm > 0 || e.durationS > 0).map((e) => e.date),
          ...rows.filter((r) => r.status === "done" || r.status === "changed").map((r) => r.day),
        ];
        setData({ rows, activeDates });
        setHidden(dismissed === today);
      } catch {
        // the proposal is optional: without data the card simply stays hidden
      }
    })();
    return () => {
      alive = false;
    };
  }, [today, version]);

  const proposal = data && !hidden ? breakReturnCard(data.rows.map(toAdaptDay), data.activeDates, today) : null;
  const visible = proposal !== null;
  useEffect(() => onVisible?.(visible), [visible, onVisible]);

  if (!data || !proposal) return null;
  const changes = proposal.changes.filter((c) => c.action !== "keep");
  const byId = new Map(data.rows.map((r) => [r.id, r]));

  function dismiss() {
    AsyncStorage.setItem(DISMISS_KEY, today).catch(() => undefined);
    setHidden(true);
  }

  async function apply() {
    if (!data) return;
    setError(false);
    try {
      await applyChanges(proposal?.changes ?? [], data.rows);
      setVersion((v) => v + 1);
      onApplied();
    } catch {
      setError(true);
      setVersion((v) => v + 1); // the plan may have changed (e.g. a coach): propose again from the current one
    }
  }

  return (
    <Card>
      <AppText variant="title">{t("plan.adapt.breakTitle")}</AppText>
      <AppText tone="muted">{t("plan.adapt.breakLead", { days: tp("plan.adapt.breakDays", proposal.skippedDays) })}</AppText>
      {changes.map((c) => (
        <AppText key={c.id}>• {changeText(c, byId.get(c.id))}</AppText>
      ))}
      {error ? <AppText tone="muted">{t("plan.day.changeError")}</AppText> : null}
      <Row>
        <Button label={t("plan.adapt.apply")} variant="secondary" onPress={() => void apply()} />
        <Button label={t("plan.adapt.breakDismiss")} variant="secondary" onPress={dismiss} />
      </Row>
    </Card>
  );
}
