import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { NutritionScreen } from "@/components/nutrition/NutritionScreen";

export const metadata: Metadata = { title: t("panel.nutrition.title") };

export default function NutritionPage() {
  return <NutritionScreen />;
}
