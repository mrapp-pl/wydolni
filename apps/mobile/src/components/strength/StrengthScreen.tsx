import { useState } from "react";
import { View } from "react-native";
import { comparePlanVsDone } from "@wydolni/core/strength";
import { restAfter } from "@wydolni/core/strength-athlete";
import { todayLocal } from "@wydolni/core/calendar";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { Segmented } from "@/components/ui/Segmented";
import { ExerciseCard, type CardActions } from "./ExerciseCard";
import { RestTimer } from "./RestTimer";
import { useStrengthDay } from "./useStrengthDay";

/** "Trening siłowy" on the phone: today's session, one-tap sets, corrections, skip, note and a rest timer. */
export function StrengthScreen() {
  const day = useStrengthDay();
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);

  if (day.state.status === "loading") return <Screen><LoadingState /></Screen>;
  if (day.state.status === "error") return <Screen><LoadErrorState onRetry={day.reload} /></Screen>;
  if (day.state.status === "empty") {
    return (
      <Screen>
        <EmptyState variant="page" icon="plan" title={t("strengthAthlete.emptyTitle")} text={t("strengthAthlete.empty")} />
      </Screen>
    );
  }

  const { loaded, history } = day.state;
  const current = loaded.sessions.find((s) => s.session.id === day.sessionId) ?? loaded.sessions[0];
  if (!current) {
    return (
      <Screen>
        <EmptyState variant="page" icon="plan" title={t("strengthAthlete.emptyTitle")} text={t("strengthAthlete.empty")} />
      </Screen>
    );
  }
  const today = todayLocal();
  const totals = current.items.reduce(
    (acc, i) => {
      const c = comparePlanVsDone(i.prescription, i.log);
      return { done: acc.done + c.doneSets, total: acc.total + c.plannedSets };
    },
    { done: 0, total: 0 },
  );

  const actions: CardActions = {
    logSet: (id, input, set) => {
      day.logSet(id, input);
      const rx = current.items.find((i) => i.prescription.id === id)?.prescription;
      const seconds = rx ? restAfter(rx, set) : null;
      setRestEndsAt(seconds === null ? null : Date.now() + seconds * 1000);
    },
    unlogSet: (id, no, side) => day.unlogSet(id, no, side),
    setStatus: (id, status, reason) => {
      if (status === "skipped") {
        const existing = current.items.find((i) => i.prescription.id === id)?.log?.athleteNote ?? "";
        day.setStatus(id, "skipped");
        if (reason) day.setNote(id, [existing, reason].filter((x) => x !== "").join(" · "));
      } else day.setStatus(id, "done");
    },
    setNote: (id, note) => day.setNote(id, note),
  };

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <AppText variant="heading" accessibilityRole="header">
          {t("strengthAthlete.title")}
        </AppText>
        <AppText tone="muted">{t("strengthAthlete.lead")}</AppText>
      </View>
      {loaded.sessions.length > 1 ? (
        <Segmented
          label={t("strengthAthlete.sessionPick")}
          value={current.session.id}
          options={loaded.sessions.map((s) => ({ value: s.session.id, label: t("strengthAthlete.sessionOption", { week: s.session.week, label: s.session.label }) }))}
          onChange={day.selectSession}
        />
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" }}>
        <AppText variant="title">{t("strengthAthlete.weekHeading", { week: current.session.week, label: current.session.label })}</AppText>
        {current.session.plannedOn === today ? <Badge tone="accent">{t("strengthAthlete.todayBadge")}</Badge> : null}
      </View>
      <AppText variant="caption" tone="muted">
        {t("strengthAthlete.progress", { done: totals.done, total: totals.total })}
      </AppText>
      {restEndsAt !== null ? <RestTimer endsAt={restEndsAt} onAdd={() => setRestEndsAt((v) => (v ?? Date.now()) + 15_000)} onClose={() => setRestEndsAt(null)} /> : null}
      {current.items.map((i) => (
        <ExerciseCard key={i.prescription.id} rx={i.prescription} log={i.log} history={history} actions={actions} />
      ))}
    </Screen>
  );
}
