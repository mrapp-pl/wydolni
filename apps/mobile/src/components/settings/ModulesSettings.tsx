import { View } from "react-native";
import { APP_MODULES, toggleModule, type AppModule } from "@wydolni/core/app-modules";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { SwitchRow } from "@/components/ui/SwitchRow";
import { saveModules, useModules } from "@/lib/modules";

const LABELS: Record<AppModule, { label: MessageKey; hint: MessageKey }> = {
  running: { label: "settings.modulesChoice.running", hint: "settings.modulesChoice.runningHint" },
  nutrition: { label: "settings.modulesChoice.nutrition", hint: "settings.modulesChoice.nutritionHint" },
  strength: { label: "settings.modulesChoice.strength", hint: "settings.modulesChoice.strengthHint" },
  coach: { label: "settings.modulesChoice.coach", hint: "settings.modulesChoice.coachHint" },
};

/** Wybór modułów: wyłączony znika z menu, dane zostają (jak w panelu web). */
export function ModulesSettings() {
  const { chosen, modules, ready } = useModules();
  if (!ready) return null;
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("settings.modulesChoice.title")}
      </AppText>
      <AppText tone="muted">{t("settings.modulesChoice.lead")}</AppText>
      <View style={{ gap: space.xs }}>
        {APP_MODULES.map((module) => (
          <View key={module}>
            <SwitchRow
              label={t(LABELS[module].label)}
              value={modules.includes(module)}
              onChange={(on) => void saveModules(toggleModule(modules, module, on))}
            />
            <AppText variant="caption" tone="muted">
              {t(LABELS[module].hint)}
            </AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
        {chosen ? t("settings.modulesChoice.savedPhone") : ""}
      </AppText>
    </Card>
  );
}
