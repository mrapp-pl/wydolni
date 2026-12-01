import { ConsentGate } from "@/components/legal/ConsentGate";
import { NutritionDay } from "@/components/nutrition/NutritionDay";

/** Dziennik żywienia to Dane o zdrowiu (art. 9 RODO): bez zgody `nutrition_data` tylko informacja z polem zgody. */
export default function NutritionScreen() {
  return (
    <ConsentGate purpose="nutrition_data" screen>
      <NutritionDay />
    </ConsentGate>
  );
}
