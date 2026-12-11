// "One glance" status of a calendar day: food, training, weight, sleep — each done / partly / empty, with a shape
// (never colour only) and a word. No scores. Weight and sleep are health data: only returned when `health` is true.

import type { NutritionCalendarCell } from "./nutrition-calendar";

export type DayStatusKey = "food" | "training" | "weight" | "sleep";
export type DayStatusState = "done" | "partly" | "empty";

export interface DayStatusItem {
  key: DayStatusKey;
  state: DayStatusState;
  /** shape that carries the state without colour: filled, half, outline */
  mark: "●" | "◐" | "○";
}

const MARK = { done: "●", partly: "◐", empty: "○" } as const;

export function dayStatusItems(c: Pick<NutritionCalendarCell, "logged" | "completeness" | "training" | "weightKg" | "sleepLogged">, health: boolean): DayStatusItem[] {
  const item = (key: DayStatusKey, state: DayStatusState): DayStatusItem => ({ key, state, mark: MARK[state] });
  const items = [
    item("food", !c.logged ? "empty" : c.completeness === "partial" ? "partly" : "done"),
    // planned and not yet done = partly; missed or no plan = empty (the missed state is spelled out in the day lines)
    item("training", c.training === "done" ? "done" : c.training === "planned" ? "partly" : "empty"),
  ];
  if (health) items.push(item("weight", c.weightKg !== null ? "done" : "empty"), item("sleep", c.sleepLogged ? "done" : "empty"));
  return items;
}
