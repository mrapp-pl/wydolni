// "Templates" source of the phone add-meal screen: pick a scale, add a saved meal template. Presentational only.

import { View } from "react-native";
import { TEMPLATE_SCALE_STEPS, scaleTemplateItems, templateTotals } from "@wydolni/core/meal-template";
import { parseTemplateItems, type MealTemplate } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Chips, Note, fmt } from "./parts";

export function TemplatesStep({
  templates,
  scale,
  onScale,
  onApply,
}: {
  templates: MealTemplate[];
  scale: string;
  onScale: (value: string) => void;
  onApply: (template: MealTemplate) => void;
}) {
  if (templates.length === 0) return <Note text={t("nutrition.add.noTemplates")} />;
  return (
    <>
      <Chips
        label={t("nutrition.add.templateScale")}
        options={TEMPLATE_SCALE_STEPS.map((step) => ({ value: String(step), label: t("nutrition.add.templateScaleOption", { factor: String(step).replace(".", ",") }) }))}
        value={scale}
        onChange={onScale}
      />
      {templates.map((tpl) => {
        const items = scaleTemplateItems(parseTemplateItems(tpl.items), Number(scale));
        return (
          <View key={tpl.id} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <AppText>{tpl.name}</AppText>
              <AppText variant="caption" tone="muted">
                {t("nutrition.add.templateLine", { count: items.length, kcal: fmt(templateTotals(items).kcal, 0) })}
              </AppText>
            </View>
            <Button
              label={t("nutrition.add.addTemplate")}
              variant="secondary"
              accessibilityLabel={t("nutrition.add.addTemplateItem", { name: tpl.name })}
              onPress={() => onApply(tpl)}
            />
          </View>
        );
      })}
    </>
  );
}
