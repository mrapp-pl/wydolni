"use client";

import { useEffect, useState } from "react";
import { loadMonth } from "@wydolni/data/nutrition-calendar-load";
import type { NutritionCalendarMonth } from "@wydolni/core/nutrition-calendar";
import { isModuleOn } from "@wydolni/core/app-modules";
import { useModules } from "@/lib/modules";
import type { Repos } from "./model";

/** Month data + retry; `data` is null while loading, when the month changes or after a failed load (`error`). */
export function useMonthData(repos: Repos, month: string | null, health: boolean | null, today: string | null) {
  const [state, setState] = useState<{ month: string; data: NutritionCalendarMonth | null; failed: boolean } | null>(null);
  const [version, setVersion] = useState(0);
  // Strength module on: the day targets in the month include the session minutes, as on the day screen (#2103).
  const strengthOn = isModuleOn(useModules(), "strength");
  useEffect(() => {
    if (!month || health === null) return;
    let cancelled = false;
    void loadMonth(repos, month, health, today, strengthOn).then(
      (data) => {
        if (!cancelled) setState({ month, data, failed: false });
      },
      () => {
        if (!cancelled) setState({ month, data: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, month, health, today, version, strengthOn]);
  const current = state && state.month === month ? state : null;
  const retry = () => {
    setState(null);
    setVersion((v) => v + 1);
  };
  return { data: current?.data ?? null, error: current?.failed ?? false, retry };
}
