import { type ProteinDistribution, proteinDistribution } from "@wydolni/core/nutrition-week";

/**
 * Protein per meal slot for one day (shared by web and phone). `dayOver` is false for today so a partial day is
 * never judged; the neutral "most of it in one meal" flag comes from core (`dominant`).
 */
export function proteinSpreadOf(meals: readonly { meal_type: string; protein_g: number | null }[], day: string, today: string): ProteinDistribution | null {
  return proteinDistribution(
    meals.map((m) => ({ slot: m.meal_type, proteinG: m.protein_g ?? 0 })),
    day < today,
  );
}
