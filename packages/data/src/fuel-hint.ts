// "Fuel for the key session" hint on the nutrition day screen (shared by web and phone).
// Gathers today's and tomorrow's day kind and target; every number comes from @wydolni/core.

import { addDays } from "@wydolni/core/calendar";
import { type FuelHint, fuelHint, fuelTargetFromMacros } from "@wydolni/core/fuel-check";
import { localDay } from "@wydolni/core/local-day";
import { type MealValues, mealTotals } from "@wydolni/core/meals";
import { type NutritionDayInput, type ResolvedNutritionDay, resolveNutritionDay } from "./nutrition-day";

/**
 * Hint for the viewed day, or null. Only for today (a "so far" comparison makes no sense for other days) and only
 * when something is logged. Tomorrow counts only when its day kind is known from the week data (plan or manual type).
 */
export function fuelHintForDay(input: NutritionDayInput, resolved: ResolvedNutritionDay, meals: readonly MealValues[], today: string = localDay()): FuelHint | null {
  if (input.day !== today || meals.length === 0 || !resolved.target) return null;
  const eaten = mealTotals([...meals]);
  const tomorrowDay = addDays(input.day, 1);
  const inWeek = input.week?.nutritionDays.some((d) => d.day === tomorrowDay) || input.week?.planDays?.some((p) => p.day === tomorrowDay);
  const tomorrow = inWeek
    ? resolveNutritionDay({
        ...input,
        day: tomorrowDay,
        nutritionDay: input.week?.nutritionDays.find((d) => d.day === tomorrowDay) ?? null,
        planDays: input.planDays === null ? null : (input.week?.planDays ?? input.planDays),
        activities: [],
        steps: null,
        strength: null, // the input carries today's strength minutes, not tomorrow's
      })
    : null;
  return fuelHint({
    today: { kind: resolved.kind, target: fuelTargetFromMacros(resolved.target.macros), logged: { kcal: eaten.kcal, carbsG: eaten.carbsG, proteinG: eaten.proteinG } },
    tomorrow: tomorrow?.target ? { kind: tomorrow.kind, target: fuelTargetFromMacros(tomorrow.target.macros) } : null,
  });
}
