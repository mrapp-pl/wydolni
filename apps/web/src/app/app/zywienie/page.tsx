import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { NutritionScreen } from "@/components/nutrition/NutritionScreen";

export const metadata: Metadata = { title: t("panel.nutrition.title") };

export default function NutritionPage() {
  return (
    <Suspense>
      <NutritionScreen />
    </Suspense>
  );
}
