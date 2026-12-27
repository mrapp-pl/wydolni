import { useEffect, useState } from "react";
import { View } from "react-native";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { adaptForAvailableSessions } from "@wydolni/core/plan-adapt";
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

const OPTIONS = ["1", "2", "3"] as const;
/** The card is offered only when the week has at least this many planned days. */
export const AVAILABLE_MIN_PLANNED_DAYS = 2;

/**
 * "Fewer sessions this week" on the phone Plan tab: 1, 2 or 3 sessions → preview of kept and dropped days with a
 * reason each (`adaptForAvailableSessions` in core) → nothing is saved until "Zastosuj zmiany"; cancel leaves the
 * plan untouched. Same rules and wording as the web `AvailablePanel`.
 */
export function AvailablePlanCard({ today, plannedDays, onApplied }: { today: string; plannedDays: number; onApplied: () => void }) {
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<(typeof OPTIONS)[number]>("2");
  const [rows, setRows] = useState<PlanDayRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const monday = startOfWeek(today);
    repos.plan.listRange(monday, addDays(monday, 6)).then(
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

  if (plannedDays < AVAILABLE_MIN_PLANNED_DAYS) return null;

  const changes = rows ? adaptForAvailableSessions(rows.map(toAdaptDay), { today, sessions: Number(sessions) }) : [];
  const byId = new Map((rows ?? []).map((r) => [r.id, r]));

  function close() {
    setOpen(false);
    setRows(null);
    setError(false);
  }

  async function apply() {
    if (!rows) return;
    setError(false);
    try {
      const count = await applyChanges(changes, rows);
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
        <Button
          label={t("plan.available.open")}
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
        {t("plan.available.title")}
      </AppText>
      <AppText tone="muted">{t("plan.available.lead")}</AppText>
      <Segmented
        label={t("plan.available.count")}
        value={sessions}
        options={OPTIONS.map((n) => ({ value: n, label: tp("plan.available.countValue", Number(n)) }))}
        onChange={setSessions}
      />
      <Notice>
        <AppText>{t("plan.available.honest")}</AppText>
      </Notice>
      {rows ? (
        changes.length === 0 ? (
          <AppText tone="muted">{t("plan.available.nothing")}</AppText>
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
      {error ? <AppText tone="muted">{t("plan.day.changeError")}</AppText> : null}
      <Row>
        <Button label={t("plan.adapt.apply")} onPress={() => void apply()} disabled={changes.length === 0} />
        <Button label={t("plan.adapt.cancel")} variant="ghost" onPress={close} />
      </Row>
    </Card>
  );
}
