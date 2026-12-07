// Meal templates: pure helpers for scaling and summing template items (no storage, no UI).
// Every number shown or saved from a template comes from here.

import { round1 } from "./round";

/** Structural subset of a template item that scaling touches; extra fields are passed through. */
export interface ScalableItem {
  name: string;
  kcal: number;
  grams?: number | null;
  servings?: number | null;
  protein_g?: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
  sugar_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export const MIN_TEMPLATE_SCALE = 0.5;
export const MAX_TEMPLATE_SCALE = 2;
/** Scale steps offered in the UI. */
export const TEMPLATE_SCALE_STEPS: readonly number[] = [
  0.5, 0.75, 1, 1.25, 1.5, 2,
];

/** Clamps a scale factor to 0.5×–2× and snaps to 0.05; non-finite input gives 1. */
export function clampTemplateScale(factor: number): number {
  if (!Number.isFinite(factor)) return 1;
  const clamped = Math.min(
    MAX_TEMPLATE_SCALE,
    Math.max(MIN_TEMPLATE_SCALE, factor),
  );
  return Math.round(clamped * 20) / 20;
}

const scaleOpt = (
  value: number | null | undefined,
  factor: number,
): number | null | undefined =>
  value === null || value === undefined ? value : round1(value * factor);

/**
 * Scales every item by `factor` (clamped to 0.5×–2×): grams, servings, kcal and macros rounded to 0.1.
 * At factor 1 the items are returned unchanged (copies).
 */
export function scaleTemplateItems<T extends ScalableItem>(
  items: readonly T[],
  factor: number,
): T[] {
  const f = clampTemplateScale(factor);
  if (f === 1) return items.map((i) => ({ ...i }));
  return items.map((i) => ({
    ...i,
    grams: scaleOpt(i.grams, f),
    servings: scaleOpt(i.servings, f),
    kcal: round1(i.kcal * f),
    protein_g: scaleOpt(i.protein_g, f),
    carbs_g: scaleOpt(i.carbs_g, f),
    fat_g: scaleOpt(i.fat_g, f),
    sugar_g: scaleOpt(i.sugar_g, f),
    fiber_g: scaleOpt(i.fiber_g, f),
    sodium_mg: scaleOpt(i.sodium_mg, f),
  }));
}

export interface TemplateTotals {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Sum of kcal and macros over items (missing macro = 0), rounded to 0.1. Empty list = zeros. */
export function templateTotals(items: readonly ScalableItem[]): TemplateTotals {
  const sum = (pick: (i: ScalableItem) => number | null | undefined) =>
    round1(items.reduce((s, i) => s + (pick(i) ?? 0), 0));
  return {
    kcal: sum((i) => i.kcal),
    proteinG: sum((i) => i.protein_g),
    carbsG: sum((i) => i.carbs_g),
    fatG: sum((i) => i.fat_g),
  };
}

/** Normalises a template name: trimmed, inner whitespace collapsed, max 60 characters. */
export function normalizeTemplateName(name: string): string {
  return name.trim().replace(/\s+/g, " ").slice(0, 60);
}

/**
 * Makes `name` unique among `existing` names (case-insensitive): "Owsianka" → "Owsianka (2)".
 * Returns "" for an empty name so callers can reject it.
 */
export function uniqueTemplateName(
  name: string,
  existing: readonly string[],
): string {
  const base = normalizeTemplateName(name);
  if (base === "") return "";
  const taken = new Set(existing.map((n) => n.toLocaleLowerCase("pl")));
  if (!taken.has(base.toLocaleLowerCase("pl"))) return base;
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = `${base.slice(0, 60 - suffix.length)}${suffix}`;
    if (!taken.has(candidate.toLocaleLowerCase("pl"))) return candidate;
  }
}
