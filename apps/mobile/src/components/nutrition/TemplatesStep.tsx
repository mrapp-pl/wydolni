// "Templates" source of the phone add-meal screen: pick a scale, add a saved meal template. Presentational only.

import { TEMPLATE_SCALE_STEPS, scaleTemplateItems, templateTotals } from "@wydolni/core/meal-template";
import { parseTemplateItems, type MealTemplate } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { TemplateRow } from "./TemplateRow";
import { Chips, Note, fmt } from "./parts";

export function TemplatesStep({
  templates,
  scale,
  onScale,
  onApply,
  onRename,
  onRemove,
}: {
  templates: MealTemplate[];
  scale: string;
  onScale: (value: string) => void;
  onApply: (template: MealTemplate) => void;
  onRename: (template: MealTemplate, next: string) => Promise<string>;
  onRemove: (template: MealTemplate) => void;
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
          <TemplateRow
            key={tpl.id}
            name={tpl.name}
            line={t("nutrition.add.templateLine", { count: items.length, kcal: fmt(templateTotals(items).kcal, 0) })}
            onApply={() => onApply(tpl)}
            onRename={(next) => onRename(tpl, next)}
            onRemove={() => onRemove(tpl)}
          />
        );
      })}
    </>
  );
}
