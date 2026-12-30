// Most między celami a żywieniem: aktywny cel wagowy ustawia deficyt albo nadwyżkę celu dnia (decyzja właściciela
// 2026-11-09 — wcześniej Cele i Żywienie liczyły cel kalorii niezależnie i pokazywały różne liczby).
// Liczenie w @wydolni/core (weightGoalPlan, goalKcalChangeForNutrition); tu tylko odczyt celu i historii.
// Cel wagowy to Dane o zdrowiu — wołaj tylko przy zgodzie `health_data` (bez niej żywienie liczy z ręcznego ustawienia).

import { addDays, weekDates } from "@wydolni/core/calendar";
import { type WeightGoalPlan, type WeightGoalPlanInput, goalKcalChangeForNutrition, recentAverageSteps, weightGoalPlan } from "@wydolni/core/goal-plan";
import type { CollectionOptions } from "./collection";
import { createGoalsRepo, directionOf } from "./goals";
import { createNutritionRepo } from "./nutrition";
import { type NutritionDayInput, resolveNutritionDay } from "./nutrition-day";
import type { KeyValueStore } from "./store";
import { ownStrengthMinutesReader } from "./strength-calendar";
import { createTrendsReader } from "./trends";
import { createWellnessRepo } from "./wellness";

/** Historia do trendu wagi i adaptacyjnego TDEE: 26 tygodni dla ekranu Trendy + 28 dni okna + 7 dni zapasu. */
export const GOAL_HISTORY_DAYS = 26 * 7 + 35;

export interface GoalEnergy {
  /** zmiana energii na dzień w kcal: ujemna = deficyt, dodatnia = nadwyżka, 0 = utrzymanie */
  change: number;
  /** pierwszy dzień, od którego cel obowiązuje (start celu) */
  from: string;
}

/**
 * Aktywny cel wagowy jako zmiana energii dla żywienia; waga i tempo liczone na `today` tak samo jak na ekranie Cele.
 * null = brak aktywnego celu albo brak danych do wyliczeń (profil, pomiar wagi).
 */
export async function activeGoalEnergy(store: KeyValueStore, today: string, options: CollectionOptions = {}): Promise<GoalEnergy | null> {
  const row = await createGoalsRepo(store, options).activeOf("weight");
  const direction = row ? directionOf(row) : null;
  if (!row || !direction) return null;
  const trends = await createTrendsReader(store, options).load(addDays(today, -GOAL_HISTORY_DAYS), today, today);
  const plan = weightGoalPlan({
    goal: { direction, startKg: row.start_value ?? row.target_value, targetKg: row.target_value, ratePctPerWeek: row.rate_pct_per_week },
    days: trends.days,
    body: trends.body,
    today,
  });
  const change = goalKcalChangeForNutrition(plan);
  return change === null ? null : { change, from: row.start_date };
}

/** Zmiana energii dla konkretnego dnia: null przed startem celu (wtedy obowiązuje ręczny deficyt). */
export const goalChangeOn = (goal: GoalEnergy | null, day: string): number | null => (goal && day >= goal.from ? goal.change : null);

/**
 * Zmiana energii na dzień (kcal; ujemna = deficyt, dodatnia = nadwyżka) z aktywnego celu wagowego dla dnia `day`.
 * null = brak aktywnego celu, dzień sprzed startu celu albo brak danych do wyliczeń — wtedy żywienie zostaje przy
 * ręcznym deficycie z „Danych do wyliczeń”.
 */
export async function goalKcalChangeFor(store: KeyValueStore, day: string, today: string, options: CollectionOptions = {}): Promise<number | null> {
  return goalChangeOn(await activeGoalEnergy(store, today, options), day);
}

// --- realne tempo: ile deficytu wychodzi z celów dnia w tygodniu -------------------------------------------------

/** Dane siedmiu dni bieżącego tygodnia (pon.–niedz.) w postaci, w jakiej cel dnia liczy Żywienie — bez zmiany z celu. */
export interface GoalWeek {
  days: NutritionDayInput[];
}

/**
 * Wczytuje tydzień zawierający `today` do policzenia realnego deficytu (weekDeficitFor). Typ dnia i bieg jak
 * w Żywieniu: ręczny wybór > plan, km z dziennika > ręcznie > z planu. Kroki: dni minione z wpisu, a dziś i dni
 * przyszłe (wpis niepełny albo żaden) ze średniej z 14 dni przed dziś — inaczej prognoza skakałaby w ciągu dnia.
 * Czyta Dane o zdrowiu i żywienia: `allowed` = obie zgody. Bez nich zwraca pusty tydzień i nie czyta posiłków ani
 * wpisów zdrowia; dziennik i siłownia nie czekają na odpowiedź.
 */
export async function loadGoalWeek(store: KeyValueStore, today: string, options: CollectionOptions = {}, allowed: boolean | Promise<boolean> = true): Promise<GoalWeek> {
  const nutrition = createNutritionRepo(store, options);
  const dates = weekDates(today);
  const gated = async () =>
    (await allowed)
      ? Promise.all([
          nutrition.getSettings(),
          nutrition.weekFor(today),
          // 28 dni bazowej linii + 7 dni zapasu, jak na ekranie Żywienia
          createWellnessRepo(store, options).range(addDays(dates[0]!, -35), dates[6]!),
        ])
      : null;
  const [own, profile, activities, strengthMinutes] = await Promise.all([
    gated(),
    nutrition.profileBody(),
    nutrition.activitiesBetween(dates[0]!, dates[6]!),
    ownStrengthMinutesReader(store, options),
  ]);
  if (!own) return { days: [] };
  const [settings, week, wellness] = own;
  const usual = recentAverageSteps(wellness, addDays(today, -1));
  return {
    days: dates.map((day) => {
      const recorded = wellness.find((w) => w.day === day)?.steps ?? null;
      return {
        day,
        settings,
        profile,
        nutritionDay: week.nutritionDays.find((d) => d.day === day) ?? null,
        planDays: week.planDays,
        activities,
        wellness,
        week,
        strength: strengthMinutes(day, activities), // same target as the day card
        steps: day < today ? (recorded ?? usual) : (usual ?? recorded),
      };
    }),
  };
}

/**
 * Średni deficyt dnia w tygodniu przy deficycie `goalDeficit` z celu wagowego — z tych samych celów dnia, które
 * pokazuje Żywienie (dni bez deficytu, przenoszenie, progi kalorii i węglowodanów). null = brak danych do celu dnia
 * (np. brak „Danych do wyliczeń”).
 */
export function weekDeficitFor(week: GoalWeek, goalDeficit: number): number | null {
  const deficits: number[] = [];
  for (const day of week.days) {
    const target = resolveNutritionDay({ ...day, goalKcalChange: -Math.max(0, goalDeficit) }).target;
    if (!target) return null;
    deficits.push(target.deficit);
  }
  return deficits.length > 0 ? deficits.reduce((a, b) => a + b, 0) / deficits.length : null;
}

/**
 * Plan celu wagowego z prognozą liczoną z realnego deficytu tygodnia (jedno miejsce dla web i mobile).
 * Bez danych tygodnia albo dla celu innego niż „schudnąć” wynik jest taki sam jak z weightGoalPlan.
 */
export function weightGoalPlanForWeek(input: Omit<WeightGoalPlanInput, "weekDeficit">, week: GoalWeek | null): WeightGoalPlan {
  const plan = weightGoalPlan(input);
  const change = goalKcalChangeForNutrition(plan);
  if (!week || change === null || change >= 0) return plan;
  const weekDeficit = weekDeficitFor(week, -change);
  return weekDeficit === null ? plan : weightGoalPlan({ ...input, weekDeficit });
}
