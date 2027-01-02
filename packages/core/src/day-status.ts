// "One glance" status of a calendar day: food, training, weight, sleep — each done / partly / empty, with a shape
// (never colour only) and a word. No scores. Weight and sleep are health data: only returned when `health` is true.

import { type NutritionCalendarCell, kcalBarFraction } from "./nutrition-calendar";

export type DayStatusKey = "food" | "training" | "weight" | "sleep";
export type DayStatusState = "done" | "partly" | "empty";

export interface DayStatusItem {
  key: DayStatusKey;
  state: DayStatusState;
  /** shape that carries the state without colour: filled, half, outline */
  mark: "●" | "◐" | "○";
}

const MARK = { done: "●", partly: "◐", empty: "○" } as const;

export function dayStatusItems(c: Pick<NutritionCalendarCell, "logged" | "completeness" | "training" | "weightKg" | "sleepLogged">, health: boolean, food = true): DayStatusItem[] {
  const item = (key: DayStatusKey, state: DayStatusState): DayStatusItem => ({ key, state, mark: MARK[state] });
  const items = [
    ...(food ? [item("food", !c.logged ? "empty" : c.completeness === "partial" ? "partly" : "done")] : []),
    // planned and not yet done = partly; missed or no plan = empty (the missed state is spelled out in the day lines)
    item("training", c.training === "done" ? "done" : c.training === "planned" ? "partly" : "empty"),
  ];
  if (health) items.push(item("weight", c.weightKg !== null ? "done" : "empty"), item("sleep", c.sleepLogged ? "done" : "empty"));
  return items;
}

/**
 * Food ring of a calendar cell: eaten against the day target, capped at a full ring. It says how much of the day is
 * logged and never judges it: no "over" state, and an unlogged day is `empty` instead of zero percent.
 */
export type FoodRing =
  | { state: "empty" }
  /** food is logged, but there is no day target to compare with */
  | { state: "noTarget" }
  | { state: "share"; fraction: number };

export function foodRing(c: Pick<NutritionCalendarCell, "logged" | "ratio">): FoodRing {
  if (!c.logged) return { state: "empty" };
  return c.ratio === null || !Number.isFinite(c.ratio) ? { state: "noTarget" } : { state: "share", fraction: kcalBarFraction(c) };
}
