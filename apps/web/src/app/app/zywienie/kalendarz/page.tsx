import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { NutritionCalendar } from "@/components/nutrition/NutritionCalendar";

export const metadata: Metadata = { title: t("nutrition.calendar.title") };

export default function NutritionCalendarPage() {
  return <NutritionCalendar />;
}
