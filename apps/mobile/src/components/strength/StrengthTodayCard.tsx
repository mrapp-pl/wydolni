import { router } from "expo-router";
import { View } from "react-native";
import type { ReadinessVerdict } from "@wydolni/core/readiness";
import { plannedSets } from "@wydolni/core/strength";
import { isHeavyPlannedSession, strengthReadinessHint } from "@wydolni/core/strength-key-run";
import { pickSession, sessionProgress, sessionTodayState, type SessionTodayState } from "@wydolni/core/strength-session";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressMeter } from "@/components/ui/ProgressMeter";
import { useStrengthOn } from "@/lib/coaching";
import { programForAthlete } from "@wydolni/data/strength";
import { strengthRepo } from "./data";

const ACTION: Record<SessionTodayState, "strength.today.start" | "strength.today.continue" | "strength.today.summary"> = {
  planned: "strength.today.start",
  inProgress: "strength.today.continue",
  done: "strength.today.summary",
};

async function load(today: string) {
  const program = (await strengthRepo.listPrograms())[0];
  if (!program) return null;
  const full = await strengthRepo.load(program.id);
  const loaded = full && programForAthlete(full);
  const chosen = loaded ? pickSession(loaded.sessions, today) : null;
  if (!chosen) return null;
  // Ciężka sesja zaplanowana na dziś (do podpowiedzi przy gorszej gotowości, #2115).
  const heavyToday = chosen.session.plannedOn === today && isHeavyPlannedSession(chosen.items, (i) => plannedSets(i.prescription));
  return { session: chosen.session, progress: sessionProgress(chosen.items), today, heavyToday };
}

/** Today's strength session for the screen's primary action: the same pick as the card below. */
export async function strengthStateOn(today: string): Promise<"planned" | "done" | "none"> {
  const chosen = await load(today);
  if (!chosen || chosen.session.plannedOn !== today) return "none";
  return chosen.progress.complete ? "done" : "planned";
}

/**
 * Ekran Dziś: najbliższy trening siłowy i jedna akcja zależnie od stanu (zacznij / kontynuuj / podsumowanie).
 * Bez planu karty nie ma (edytor jest w przeglądarce).
 * `readiness`: dzisiejszy werdykt gotowości (tylko ze zgodą na dane o zdrowiu) — przy ciężkiej sesji dziś dodaje podpowiedź.
 */
export function StrengthTodayCard({ readiness = null }: { readiness?: ReadinessVerdict | null }) {
  const { data } = useLocalData(load);
  const { on } = useStrengthOn();
  if (!on || !data) return null;
  const { session, progress, today, heavyToday } = data;
  const label = t("strength.athlete.sessionLabel", { week: session.week, label: session.label });
  const progressText = t("strength.athlete.progress", { done: progress.finished, total: progress.total });
  const state = sessionTodayState(progress);
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <AppText variant="title">{session.plannedOn === today ? t("strength.today.titleToday") : t("strength.today.title")}</AppText>
        <AppText>{label}</AppText>
        {strengthReadinessHint(readiness, heavyToday) ? <AppText tone="muted">{t("strength.today.readinessHint")}</AppText> : null}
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
