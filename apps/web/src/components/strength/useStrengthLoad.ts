"use client";

import { isModuleOn } from "@wydolni/core/app-modules";
import { addDays } from "@wydolni/core/calendar";
import type { StrengthLoadRow } from "@wydolni/core/strength-load";
import { strengthLoadIn } from "@wydolni/data/strength-calendar";
import { useLocalData } from "@/components/plan/data";
import { getStore } from "@/lib/data";
import { useModules } from "@/lib/modules";

const NONE: readonly StrengthLoadRow[] = [];

/**
 * Strength-module sessions of the last `days` days as estimated training-load rows (#2100). Empty while loading and
 * when the strength module is off, so load numbers stay exactly as before for users without the module.
 */
export function useStrengthLoad(days: number): readonly StrengthLoadRow[] {
  const on = isModuleOn(useModules(), "strength");
  const { data } = useLocalData((today) => strengthLoadIn(getStore(), addDays(today, -(days - 1)), today), `strength-load-${days}`);
  return on && data ? data : NONE;
}
