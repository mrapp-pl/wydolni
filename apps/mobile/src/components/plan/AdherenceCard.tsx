import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { adaptNextWeek, weeklyAdherence } from "@wydolni/core/plan-adherence";
import type { ExecutedDay, PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Row } from "@/components/ui/Row";
import { applyChanges, changeText, toAdaptDay } from "./adapt";
import { repos } from "./data";

const DISMISS_KEY = "wydolni.adherence.dismissed";

/**
 * Next-week proposal after a week with less than half of the planned runs (`weeklyAdherence`): shorter runs, or just a
 * note after a partly done week. Nothing changes by itself — "Apply" saves, dismiss hides the card until next week
 * (remembered on the device, no database).
 */
export function AdherenceCard({ today, onApplied }: { today: string; onApplied: () => void }) {
  const weekStart = startOfWeek(today);
  const [rows, setRows] = useState<PlanDayRow[] | null>(null);
  const [runs, setRuns] = useState<ExecutedDay[]>([]);
  const [hidden, setHidden] = useState(true);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [loaded, logged, dismissed] = await Promise.all([
          repos.plan.listRange(addDays(weekStart, -7), addDays(weekStart, 6)),
          // Logged runs of the reviewed week count for unticked plan days, as on the last-week card (#2130).
          repos.plan.executed(addDays(weekStart, -7), addDays(weekStart, -1)).catch(() => []),
          AsyncStorage.getItem(DISMISS_KEY).catch(() => null),
        ]);
        if (!alive) return;
        setRuns(logged);
        setRows(loaded);
        setHidden(dismissed === weekStart);
      } catch {
        // the proposal is optional: without data the card simply stays hidden
      }
    })();
    return () => {
      alive = false;
    };
  }, [weekStart, version]);

  if (!rows || hidden) return null;
  const days = rows.map(toAdaptDay);
  const { next } = weeklyAdherence(days, { weekOf: addDays(weekStart, -7), runs });
  const changes = adaptNextWeek(days, { proposal: next, from: today });
  const info = next.code === "REPEAT_WEEK";
  if (changes.length === 0 && !info) return null;
  const byId = new Map(rows.map((r) => [r.id, r]));

  function dismiss() {
    AsyncStorage.setItem(DISMISS_KEY, weekStart).catch(() => undefined);
    setHidden(true);
  }

  async function apply() {
    setError(false);
    try {
      await applyChanges(changes, rows ?? []);
      setVersion((v) => v + 1);
      onApplied();
    } catch {
      setError(true);
      setVersion((v) => v + 1); // the plan may have changed (e.g. a coach): propose again from the current one
    }
  }

  return (
    <Card>
      <AppText variant="title">{t("plan.adapt.adherence.title")}</AppText>
      <AppText tone="muted">{t(info ? "plan.adapt.adherence.repeat" : "plan.adapt.adherence.reduce")}</AppText>
      {info ? null : changes.map((c) => <AppText key={c.id}>• {changeText(c, byId.get(c.id))}</AppText>)}
      {error ? <AppText tone="muted">{t("plan.day.changeError")}</AppText> : null}
      {info ? (
        <Button label={t("plan.adapt.adherence.ok")} variant="secondary" onPress={dismiss} />
      ) : (
        <Row>
          <Button label={t("plan.adapt.apply")} variant="secondary" onPress={() => void apply()} />
          <Button label={t("plan.adapt.adherence.dismiss")} variant="secondary" onPress={dismiss} />
        </Row>
      )}
    </Card>
  );
}
