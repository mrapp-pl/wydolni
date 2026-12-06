import { useState } from "react";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { firstRunChoices, FIRST_RUN_DISMISS_KEY, type FirstRunChoice, type FirstRunUserType } from "@wydolni/core/first-run";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Row } from "@/components/ui/Row";
import { StepFlow } from "@/components/ui/StepFlow";
import { Pressable } from "react-native";
import { useAppTheme } from "@/theme";

const ROUTE: Record<FirstRunChoice, string> = {
  plan: "/plan",
  meal: "/zywienie?focus=meal",
  workout: "/dziennik",
};

export async function readFirstRunDismissed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(FIRST_RUN_DISMISS_KEY)) === "1";
  } catch {
    return false;
  }
}

/**
 * Pierwsze uruchomienie na telefonie (kierunek §5.6): jedno pytanie naraz, potem jeden przycisk do właściwego ekranu.
 * Odpowiednik `FirstRunCard` z weba (te same teksty i logika z `@wydolni/core/first-run`). Pominięcie zapamiętane na urządzeniu.
 */
export function FirstRunCard({ userType, onDismiss }: { userType: FirstRunUserType; onDismiss: () => void }) {
  const { c } = useAppTheme();
  const [choice, setChoice] = useState<FirstRunChoice | null>(null);

  const skip = (
    <Button
      label={t("dashboard.firstRun.skip")}
      variant="secondary"
      onPress={() => {
        AsyncStorage.setItem(FIRST_RUN_DISMISS_KEY, "1").catch(() => undefined);
        onDismiss();
      }}
    />
  );

  if (!choice) {
    return (
      <StepFlow
        step={1}
        total={2}
        progressLabel={t("dashboard.firstRun.progress", { n: 1, total: 2 })}
        title={t("dashboard.firstRun.question")}
        hint={t("dashboard.firstRun.hint")}
        actions={skip}
      >
        {firstRunChoices(userType).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            onPress={() => setChoice(option)}
            style={{ minHeight: 48, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, gap: 2 }}
          >
            <AppText variant="label">{t(`dashboard.firstRun.${option}`)}</AppText>
            <AppText variant="caption" tone="muted">
              {t(`dashboard.firstRun.${option}Hint`)}
            </AppText>
          </Pressable>
        ))}
      </StepFlow>
    );
  }

  return (
    <StepFlow
      step={2}
      total={2}
      progressLabel={t("dashboard.firstRun.progress", { n: 2, total: 2 })}
      title={t(`dashboard.firstRun.${choice}Title`)}
      hint={t(`dashboard.firstRun.${choice}Next`)}
      actions={
        <Row>
          <Button label={t("dashboard.firstRun.back")} variant="secondary" onPress={() => setChoice(null)} />
          <Button label={t(`dashboard.firstRun.${choice}Go`)} onPress={() => router.navigate(ROUTE[choice] as never)} />
        </Row>
      }
    />
  );
}
