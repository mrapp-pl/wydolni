import { router } from "expo-router";
import { View } from "react-native";
import { pickSession, sessionProgress, sessionTodayState, type SessionTodayState } from "@wydolni/core/strength-session";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressMeter } from "@/components/ui/ProgressMeter";
import { useModuleOn } from "@/lib/modules";
import { strengthRepo } from "./data";

const ACTION: Record<SessionTodayState, "strength.today.start" | "strength.today.continue" | "strength.today.summary"> = {
  planned: "strength.today.start",
  inProgress: "strength.today.continue",
  done: "strength.today.summary",
};

async function load(today: string) {
  const program = (await strengthRepo.listPrograms())[0];
  if (!program) return null;
  const loaded = await strengthRepo.load(program.id);
  const chosen = loaded ? pickSession(loaded.sessions, today) : null;
  if (!chosen) return null;
  return { session: chosen.session, progress: sessionProgress(chosen.items), today };
}

/**
 * Ekran Dziś: najbliższy trening siłowy i jedna akcja zależnie od stanu (zacznij / kontynuuj / podsumowanie).
 * Bez planu karty nie ma (edytor jest w przeglądarce).
 */
export function StrengthTodayCard() {
  const { data } = useLocalData(load);
  const { on } = useModuleOn("strength");
  if (!on || !data) return null;
  const { session, progress, today } = data;
  const label = t("strength.athlete.sessionLabel", { week: session.week, label: session.label });
  const progressText = t("strength.athlete.progress", { done: progress.finished, total: progress.total });
  const state = sessionTodayState(progress);
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <AppText variant="title">{session.plannedOn === today ? t("strength.today.titleToday") : t("strength.today.title")}</AppText>
        <AppText>{label}</AppText>
        {progress.total > 0 ? (
          <View style={{ gap: space.xs }}>
            {progress.complete ? <AppText tone="muted">{t("strength.athlete.complete")}</AppText> : null}
            <ProgressMeter domain="move" value={progress.finished} target={progress.total} label={progressText}>
              <AppText variant="label">{progressText}</AppText>
            </ProgressMeter>
          </View>
        ) : null}
        <Button label={t(ACTION[state])} variant="secondary" onPress={() => router.navigate("/silownia")} />
      </View>
    </Card>
  );
}
